create or replace function sleigh_private.release_rooms() returns trigger
language plpgsql set search_path = '' as $$
declare
  removed integer := (select count(*) from deleted_rooms);
begin
  if removed > 0 then
    update sleigh_private.capacity set rooms = rooms - removed where rooms >= removed;
    if not found then
      raise exception 'Invalid board count';
    end if;
  end if;
  return null;
end;
$$;
