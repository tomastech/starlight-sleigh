import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

export async function createFixture() {
  const migrations = ['20261213000000_friends.sql', '20261213172000_release_capacity.sql']
  const db = new PGlite()
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
      create schema cron;
      create table cron.job (
        jobid bigint generated always as identity primary key,
        jobname text, schedule text, command text, username text default current_user
      );
      create table cron.job_run_details (jobid bigint, end_time timestamptz);
      create function cron.schedule(text, text, text) returns bigint language sql as $$
        insert into cron.job (jobname, schedule, command) values ($1, $2, $3) returning jobid;
      $$;
    `)
    for (const file of migrations) {
      const sql = await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8')
      await db.exec(sql.replace('create extension if not exists pg_cron;', ''))
    }
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}
