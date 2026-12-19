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
    delete from public.join_attempts where auth_user_id = u; -- dodge the 20-joins-a-minute limit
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

  -- 7. same evening: the match before last comes back before the last match ------
  delete from app_private.question_views;
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select u, q, now() - interval '2 hours' from unnest(array[h, g]) u, unnest(pool[1:(n / 2)]) q;
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select u, q, now() - interval '20 minutes' from unnest(array[h, g]) u, unnest(pool[(n / 2 + 1):]) q;
  for i in 1..5 loop
    ids := tests.fresh_room(h, array[g], n / 2);
    perform tests.ok(pool[1:(n / 2)] @> ids, format('same evening: last match never replays first (run %s)', i));
    delete from app_private.question_views where last_seen_at > now() - interval '5 minutes';
  end loop;

  -- 8. a whole match shares one recency: views are stamped with the match start ---
  delete from app_private.question_views;
  ids := tests.fresh_room(h, array[g], 3);
  perform tests.ok((select count(distinct v.last_seen_at) from app_private.question_views v
                     where v.auth_user_id = h) = 1, 'a view is stamped with its match start');

  -- 9. similar questions are never adjacent when that can be avoided -------------
  for i in 1..20 loop
    delete from app_private.question_views;
    ids := tests.fresh_room(gen_random_uuid(), array[g], 10 + (i % 2) * (n - 10));
    perform tests.ok(not exists (
      select 1 from generate_subscripts(ids, 1) s
        join public.questions a on a.id = ids[s]
        join public.questions b on b.id = ids[s + 1]
       where app_private.question_kind(a.numeric_unit, a.prompt)
           = app_private.question_kind(b.numeric_unit, b.prompt)),
      format('no two questions of one kind in a row (run %s, %s rounds)', i, cardinality(ids)));
  end loop;

  -- 10. kinds are drawn in proportion: years (6 of 24) never flood a 10-round match --
  for i in 1..20 loop
    delete from app_private.question_views;
    ids := tests.fresh_room(gen_random_uuid(), array[g], 10);
    perform tests.ok((select count(*) from unnest(ids) x join public.questions q on q.id = x
                       where app_private.question_kind(q.numeric_unit, q.prompt) = 'u:سنه') <= 4,
                     format('one kind stays proportional (run %s)', i));
  end loop;

  -- 11. kind normalization -------------------------------------------------------
  perform tests.ok(app_private.question_kind(null, 'اِذكر دولةً عربية؟') = app_private.question_kind('', 'أذكر دوله أفريقية'),
                   'kinds ignore tashkeel, alef forms and taa marbuta');
  perform tests.ok(app_private.question_kind('سنة', 'في أي سنة؟') <> app_private.question_kind('متر', 'في أي سنة؟'),
                   'a unit decides the kind for الأقرب صح');
  perform tests.ok(app_private.spread_by_kind('{}') = '{}', 'spreading nothing returns nothing');

  -- 12. related questions (prompt words for الأقرب صح, shared answers for المتكرر غلط) ------
  perform tests.ok(app_private.related_signatures(app_private.topic_words('في أي عام ميلادي بُعث الرسول محمد ﷺ؟'),
                                                  app_private.topic_words('في أي عام هجري بُعث الرسول محمد ﷺ؟')),
                   'same event in Gregorian and Hijri years is related');
  perform tests.ok(app_private.related_signatures(app_private.topic_words('في أي عام افتُتحت قناة السويس؟'),
                                                  app_private.topic_words('في أي عام ميلادي افتُتحت قناة السويس الجديدة؟')),
                   'Suez Canal and New Suez Canal are related');
  perform tests.ok(not app_private.related_signatures(app_private.topic_words('في أي عام صدر أول iPhone؟'),
                                                      app_private.topic_words('في أي عام ميلادي أُرسلت أول رسالة SMS؟')),
                   'scaffolding words alone do not relate two questions');
  perform tests.ok(app_private.related_signatures('{a:x,a:y,a:z}', '{a:x,a:y,a:z,a:v,a:w,a:u}')
                   and not app_private.related_signatures('{a:x,a:y,a:q}', '{a:x,a:y,a:z,a:v,a:w,a:u}')
                   and not app_private.related_signatures('{a:x,a:y,a:z,a:1,a:2,a:3,a:4,a:5}', '{a:x,a:y,a:z,a:6,a:7,a:8,a:9,a:0}'),
                   'answers: related at 3+ shared and 40%+ of the smaller list');

  -- 13. a match never holds two related questions while unrelated ones remain ------------
  create temp table orig_prompts on commit drop as select id, prompt from public.questions where id = any (pool[1:2]);
  update public.questions set prompt = 'في أي عام ميلادي بُعث الرسول محمد ﷺ؟' where id = pool[1];
  update public.questions set prompt = 'في أي عام هجري بُعث الرسول محمد ﷺ؟' where id = pool[2];
  for i in 1..20 loop
    delete from app_private.question_views;
    ids := tests.fresh_room(gen_random_uuid(), array[g], 10);
    perform tests.ok(not (ids @> pool[1:2]), format('related questions never share a match (run %s)', i));
  end loop;
  -- When the pool runs out they may share a match, but never side by side.
  for i in 1..10 loop
    delete from app_private.question_views;
    ids := tests.fresh_room(gen_random_uuid(), array[g], n);
    perform tests.ok(ids @> pool[1:2] and abs(array_position(ids, pool[1]) - array_position(ids, pool[2])) > 1,
                     format('forced related questions are not adjacent (run %s)', i));
  end loop;
  -- Skipping a related question never brings back the match just played.
  delete from app_private.question_views;
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select u, q, now() - interval '20 minutes' from unnest(array[h, g]) u, unnest(pool[3:]) q;
  ids := tests.fresh_room(h, array[g], 2);
  perform tests.ok(ids @> pool[1:2], 'freshness wins over relatedness');
  update public.questions q set prompt = o.prompt from orig_prompts o where o.id = q.id;

  delete from app_private.question_views;
  raise notice 'ALL FRESH-QUESTION TESTS PASSED';
end;
$$;
