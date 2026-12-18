-- Room cleanup and security hardening (2026-12-18).
--  * Rooms idle for 24 h (expires_at, bumped on every state change) are marked EXPIRED.
--  * Expired rooms are deleted after a 7-day grace period. Players, rounds, submissions,
--    scores, reviews, wagers, incidents and logs go with them (ON DELETE CASCADE).
--    Final match results (player_match_results) and per-player question history are kept.
--  * Short-lived rate-limit rows (join_attempts) are pruned after a day.
--  * Runs hourly through pg_cron where it exists; nothing is scheduled on a plain Postgres.
--  * Defence in depth: RLS on the three private tables that lacked it.
--  * The unused legacy lamma_private schema (empty, callable by any signed-in user) is dropped.

create or replace function app_private.cleanup_rooms()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_expired int;
  v_deleted int;
  v_attempts int;
begin
  update public.rooms
     set phase = 'EXPIRED', state_version = state_version + 1, updated_at = now()
   where phase <> 'EXPIRED' and expires_at < now();
  get diagnostics v_expired = row_count;

  delete from public.rooms
   where phase = 'EXPIRED' and expires_at < now() - interval '7 days';
  get diagnostics v_deleted = row_count;

  delete from public.join_attempts where attempted_at < now() - interval '1 day';
  get diagnostics v_attempts = row_count;

  return jsonb_build_object('expired', v_expired, 'deleted', v_deleted, 'join_attempts', v_attempts);
end;
$$;
revoke all on function app_private.cleanup_rooms() from public, anon, authenticated;

create index if not exists rooms_expires_idx on public.rooms (expires_at);
create index if not exists join_attempts_at_idx on public.join_attempts (attempted_at);

alter table app_private.admins enable row level security;
alter table app_private.admin_audit enable row level security;
alter table app_private.question_views enable row level security;
revoke all on app_private.admins, app_private.admin_audit, app_private.question_views
  from public, anon, authenticated;

drop schema if exists lamma_private cascade;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'lamma-room-cleanup';
    perform cron.schedule('lamma-room-cleanup', '17 * * * *', 'select app_private.cleanup_rooms()');
  else
    raise notice 'pg_cron not available: room cleanup is not scheduled';
  end if;
end $$;
