begin;

create extension if not exists pg_cron;

create schema sleigh_private;
revoke all on schema sleigh_private from public, anon, authenticated, service_role;

create table sleigh_private.rooms (
  id uuid primary key,
  hard_stop timestamptz not null,
  expires timestamptz not null check (expires <= hard_stop),
  members jsonb not null
);

create table sleigh_private.capacity (
  rooms integer not null check (rooms between 0 and 100000),
  next_credit timestamptz not null
);

insert into sleigh_private.capacity values (0, '-infinity');
alter table sleigh_private.rooms enable row level security;
alter table sleigh_private.capacity enable row level security;
revoke all on all tables in schema sleigh_private from public, anon, authenticated, service_role;

create function sleigh_private.release_rooms() returns trigger
language plpgsql set search_path = '' as $$
declare
  removed integer := (select count(*) from deleted_rooms);
begin
  if removed > 0 then
    update sleigh_private.capacity set rooms = rooms - removed;
  end if;
  return null;
end;
$$;

revoke all on function sleigh_private.release_rooms() from public, anon, authenticated, service_role;
create trigger release_rooms after delete on sleigh_private.rooms
referencing old table as deleted_rooms for each statement execute function sleigh_private.release_rooms();

create function public.sleigh_friends(
  p_action text, p_player text, p_room text default null,
  p_name text default null, p_score integer default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  board sleigh_private.rooms%rowtype;
  checked_at timestamptz;
  player_key text;
  member jsonb;
  member_count integer;
  name_taken boolean;
  changed boolean := false;
begin
  if p_action is null or p_action not in ('create', 'join', 'score', 'read', 'leave')
    or p_player is null or octet_length(p_player) <> 32 or p_player collate "C" !~ '^[0-9a-f]{32}$'
    or (p_action = 'create') <> (p_room is null)
    or (p_room is not null and (octet_length(p_room) <> 32 or p_room collate "C" !~ '^[0-9a-f]{32}$'))
    or (p_action in ('create', 'join')) <> (p_name is not null)
    or (p_name is not null and (octet_length(p_name) > 12 or p_name collate "C" !~ '^[a-zA-Z0-9]{1,12}$'))
    or (p_action = 'score') <> (p_score is not null)
    or (p_score is not null and p_score not between 0 and 999999) then
    return '{"error":"invalid"}';
  end if;

  if p_action = 'create' then
    checked_at := clock_timestamp();
    update sleigh_private.capacity
      set rooms = rooms + 1, next_credit = greatest(checked_at, next_credit) + interval '1 second'
      where rooms < 100000 and next_credit <= checked_at + interval '59 seconds';
    if not found then
      return '{"error":"busy"}';
    end if;
    board.id := gen_random_uuid();
    board.hard_stop := checked_at + interval '1440 hours';
    board.members := '{}';
  else
    if p_action = 'read' then
      select * into board from sleigh_private.rooms where id = p_room::uuid;
    else
      select * into board from sleigh_private.rooms where id = p_room::uuid for update;
    end if;
    checked_at := clock_timestamp();
    if not found or board.expires <= checked_at then
      return '{"error":"expired"}';
    end if;
  end if;

  player_key := left(encode(sha256(uuid_send(board.id) || decode(p_player, 'hex')), 'hex'), 32);
  member := board.members -> player_key;
  if p_action in ('create', 'join') then
    if member is null then
      select count(*), bool_or(lower((value ->> 0) collate "C") = lower(p_name collate "C"))
        into member_count, name_taken from jsonb_each(board.members);
      if name_taken then
        return '{"error":"taken"}';
      elsif member_count >= 16 then
        return '{"error":"full"}';
      end if;
      board.members := board.members || jsonb_build_object(player_key, jsonb_build_array(p_name, 0));
      changed := true;
    elsif member ->> 0 <> p_name then
      return '{"error":"invalid"}';
    end if;
  elsif member is null then
    return '{"error":"missing"}';
  elsif p_action = 'leave' then
    board.members := board.members - player_key;
    if board.members = '{}' then
      delete from sleigh_private.rooms where id = board.id;
    else
      update sleigh_private.rooms set members = board.members where id = board.id;
    end if;
    return '{"left":true}';
  elsif p_action = 'score' and p_score > (member ->> 1)::integer then
    board.members := jsonb_set(board.members, array[player_key, '1'], to_jsonb(p_score));
    changed := true;
  end if;

  if changed then
    board.expires := least(board.hard_stop, checked_at + interval '720 hours');
    if p_action = 'create' then
      insert into sleigh_private.rooms values (board.*);
    else
      update sleigh_private.rooms set members = board.members, expires = board.expires where id = board.id;
    end if;
  end if;

  return jsonb_build_object(
    'room', replace(board.id::text, '-', ''),
    'me', board.members -> player_key ->> 0,
    'expires', floor(extract(epoch from board.expires))::bigint,
    'rows', (select jsonb_agg(value order by (value ->> 1)::integer desc, (value ->> 0) collate "C")
             from jsonb_each(board.members))
  );
end;
$$;

revoke all on function public.sleigh_friends(text, text, text, text, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.sleigh_friends(text, text, text, text, integer) to anon;

select cron.schedule('sleigh-friends-expiration', '0 * * * *', $job$
  delete from sleigh_private.rooms where expires <= now();
  delete from cron.job_run_details
    where jobid in (
      select jobid from cron.job where jobname = 'sleigh-friends-expiration' and username = current_user
    ) and end_time < now() - interval '24 hours';
$job$);

commit;
