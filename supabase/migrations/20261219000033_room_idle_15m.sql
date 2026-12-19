-- Rooms end after 15 minutes without activity (owner decision 2026-12-19), not 24 hours.
--
-- "Activity" is anything that already moves the room on the server: every state change
-- (app_private.bump: joins, starts, answers, reveals, next round, reactions…) and, from now on,
-- every chat change. There is no heartbeat: a room left open on a screen with nobody acting
-- for 15 minutes ends, by design. Answer timers are at most 60 s, so a game in progress
-- always moves well inside the window.
--
-- Expiry itself is unchanged: cleanup_rooms() marks the room EXPIRED (chat deleted at once,
-- migration 032) and deletes the row 7 days later. It now runs every 5 minutes instead of
-- hourly, so a room really ends 15–20 minutes after its last activity. Final results are
-- captured on FINISHED and are not affected.

alter table public.rooms alter column expires_at set default now() + interval '15 minutes';

create or replace function app_private.bump(p_room_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.rooms
     set state_version = state_version + 1,
         updated_at = now(),
         expires_at = now() + interval '15 minutes'
   where id = p_room_id;
$$;

-- Chat keeps a room alive too, still without touching state_version.
create or replace function app_private.chat_touch(p_room_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.rooms
     set chat_version = chat_version + 1,
         expires_at = greatest(expires_at, now() + interval '15 minutes')
   where id = p_room_id;
$$;
revoke all on function app_private.chat_touch(uuid) from public, anon, authenticated;

-- Live rooms move to the new window, starting now, so nobody is cut off by the switch.
update public.rooms
   set expires_at = least(expires_at, now() + interval '15 minutes')
 where phase <> 'EXPIRED';

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'lamma-room-cleanup';
    perform cron.schedule('lamma-room-cleanup', '*/5 * * * *', 'select app_private.cleanup_rooms()');
  else
    raise notice 'pg_cron not available: room cleanup is not scheduled';
  end if;
end $$;
