-- Fresh questions across matches (migration 011). Run with scripts/test-db.sh after engine tests.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- Creates a room hosted by p_host with p_guests, starts it with p_rounds, returns the picked question ids.
create or replace function tests.fresh_room(p_host uuid, p_guests uuid[], p_rounds int) returns uuid[]
language plpgsql as $$
declare room jsonb; rid uuid; u uuid; ids uuid[];
begin
  perform tests.login(p_host);
  room := public.create_room('هند', '🦊');
  rid := (room ->> 'room_id')::uuid;
  update public.players set joined_at = now() - interval '1 hour' where room_id = rid; -- dodge the 5-rooms rate limit
  foreach u in array p_guests loop
    perform tests.login(u);
    perform public.join_room(room ->> 'code', 'ضيف', '🐼');
  end loop;
  perform tests.login(p_host);
  perform public.update_room_settings(rid, 'closest', least(p_rounds, 20), 60);
  if p_rounds > 20 then
    update public.rooms set settings = settings || jsonb_build_object('rounds', p_rounds) where id = rid;
  end if;
  perform public.start_game(rid);
  select question_ids into ids from public.rooms where id = rid;
  return ids;
end;
$$;

do $$
declare
  h uuid := gen_random_uuid();
  g uuid := gen_random_uuid();
  newbie uuid := gen_random_uuid();
  pool uuid[];
  unseen uuid[];
  oldest uuid[];
  half uuid;
  ids uuid[];
  n int;
begin
  select array_agg(q.id order by q.id) into pool
    from public.questions q join public.private_answer_keys k on k.question_id = q.id
    left join public.question_packs pk on pk.id = q.pack_id
   where q.game_type = 'closest' and q.status = 'published' and (q.pack_id is null or pk.status = 'published');
  n := cardinality(pool);
  perform tests.ok(n >= 12, format('closest pool has enough questions (%s)', n));

  -- 1. one match: distinct questions, round 1 recorded for every player ---------
  ids := tests.fresh_room(h, array[g], 10);
  perform tests.ok(cardinality(ids) = 10 and (select count(distinct x) from unnest(ids) x) = 10,
                   'a match never repeats a question');
  perform tests.ok((select count(*) from app_private.question_views
                     where question_id = ids[1] and auth_user_id in (h, g)) = 2,
                   'starting a round records the question as seen for every player');

  -- 2. unseen questions win: both players have seen everything except 5 --------
  delete from app_private.question_views;
  unseen := pool[1:5];
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select u, q, now() - interval '1 hour' from unnest(array[h, g]) u, unnest(pool[6:]) q;
  ids := tests.fresh_room(h, array[g], 5);
  perform tests.ok(ids @> unseen and unseen @> ids, 'questions nobody in the room has seen come first');

  -- 3. seen by fewer players beats seen by more ---------------------------------
  delete from app_private.question_views;
  half := pool[1];
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select u, q, now() from unnest(array[h, g]) u, unnest(pool[2:]) q;
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at) values (h, half, now());
  ids := tests.fresh_room(h, array[g], 1);
  perform tests.ok(ids[1] = half, 'a question seen by one player beats one seen by both');

  -- 4. pool exhausted: the ones seen longest ago come back first ----------------
  delete from app_private.question_views;
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select u, pool[i], now() - make_interval(days => i)
    from unnest(array[h, g]) u, generate_series(1, n) i;
  oldest := array[pool[n], pool[n-1], pool[n-2]];
  ids := tests.fresh_room(h, array[g], 3);
  perform tests.ok(ids @> oldest and oldest @> ids, 'when everything was seen, the oldest seen come back');
  perform tests.ok(cardinality(tests.fresh_room(h, array[g], n)) = n, 'a match still starts with the whole pool seen');

  -- 5. other people's history does not matter ------------------------------------
  delete from app_private.question_views;
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select u, q, now() from unnest(array[h, g]) u, unnest(pool[4:]) q;
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select newbie, q, now() from unnest(pool[1:3]) q;
  ids := tests.fresh_room(h, array[g], 3);
  perform tests.ok(ids @> pool[1:3] and pool[1:3] @> ids, 'history of players not in the room is ignored');

  -- 6. random within a tier: fresh starts with no history differ ----------------
  ids := null;
  for i in 1..5 loop
    delete from app_private.question_views;
    if ids is distinct from null and ids is distinct from tests.fresh_room(gen_random_uuid(), array[g], 5) then
      ids := '{}'; exit;
    end if;
    ids := tests.fresh_room(gen_random_uuid(), array[g], 5);
  end loop;
  perform tests.ok(ids = '{}', 'picks stay random among equally fresh questions');

  delete from app_private.question_views;
  raise notice 'ALL FRESH-QUESTION TESTS PASSED';
end;
$$;
