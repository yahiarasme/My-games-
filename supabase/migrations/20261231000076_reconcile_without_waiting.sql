-- Snapshots no longer queue behind each other at a round or wager deadline.
-- Before: every get_room_snapshot past the deadline blocked on the round's advisory lock (held to the
-- end of the caller's whole transaction) or on the room row lock, so N players made a queue and
-- each waiting request kept an API connection. Live on 2026-12-31 (rooms of 9-10 players): 8 requests
-- waited up to 7 s, which starved the API connection pool and slowed every other call too.
-- Now: whoever gets the lock settles the round; the others skip settling and return the current
-- snapshot. The settle bumps state_version, so their phones refetch through Realtime straight after.

create or replace function app_private.reconcile_phase(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  rd public.rounds;
  v_grace interval;
  v_submitted int;
begin
  select * into r from public.rooms where id = p_room_id;

  if r.phase = 'WAGER' then
    if clock_timestamp() > (r.wager ->> 'deadline_at')::timestamptz then
      select * into r from public.rooms where id = p_room_id for update skip locked;
      if r.id is null then return; end if;  -- another request is settling this room
      if r.phase = 'WAGER' and clock_timestamp() > (r.wager ->> 'deadline_at')::timestamptz then
        perform app_private.advance_wager(p_room_id);
      end if;
    end if;
    return;
  end if;

  if r.phase <> 'ANSWERING' then return; end if;

  select * into rd from public.rounds
   where room_id = r.id and session_number = r.session_number and round_number = r.current_round_number;
  if rd.id is null or rd.state <> 'ANSWERING' then return; end if;

  v_grace := make_interval(secs => coalesce((r.settings ->> 'submit_grace_ms')::numeric, 1000) / 1000.0);
  select count(*) into v_submitted from public.submissions s
   where s.round_id = rd.id and s.player_id = any (rd.eligible_player_ids);

  if clock_timestamp() > rd.deadline_at + v_grace
     or (coalesce((r.settings ->> 'early_lock')::boolean, true)
         and v_submitted >= cardinality(rd.eligible_player_ids)) then
    -- Same key as app_private.lock_round, but never wait for it.
    if not pg_try_advisory_xact_lock(hashtextextended('round:' || rd.id::text, 0)) then return; end if;
    perform app_private.finalize_round(rd.id);
  end if;
end;
$$;

-- reconcile_host has the same shape (for update on the room) but is left alone here: the host-transfer work changes it.
