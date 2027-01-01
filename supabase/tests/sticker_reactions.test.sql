-- Reactions only accept the three worn stickers (migration 063). Sourced by scripts/test-stickers.sh after stickers.test.sql,
-- which defines tests.login / tests.ok / tests.expect_error / tests.worn.
\set ON_ERROR_STOP 1
reset role;
update app_private.shop_rollout set enabled = true;

create or replace function tests.sr_uid(i int) returns uuid language sql immutable as $$
  select ('5e000000-0000-4000-8000-00000000000' || i)::uuid $$;
create or replace function tests.sr_wear(p_uid uuid, a text, b text, c text) returns void language sql security definer as $$
  delete from public.sticker_equipped where profile_id = p_uid;
  insert into public.sticker_equipped(profile_id, slot, kind)
    select p_uid, s, k from (values (1, a, 'pro'), (2, b, 'laugh'), (3, c, 'doubt')) v(s, k, d) where k <> d; $$;
create or replace function tests.sr_reactions(p_round uuid, p_target uuid) returns text language sql security definer as $$
  select coalesce(string_agg(pl.display_name || ':' || ar.kind, ',' order by pl.display_name), '')
    from app_private.answer_reactions ar join public.players pl on pl.id = ar.reactor_id
   where ar.round_id = p_round and ar.target_id = p_target $$;
create or replace function tests.sr_version(p_room uuid) returns bigint language sql security definer as $$
  select state_version from public.rooms where id = p_room $$;
create or replace function tests.sr_soft(p_room uuid) returns bigint language sql security definer as $$
  select soft_version from public.rooms where id = p_room $$;
create or replace function tests.sr_deadline(p_round uuid) returns void language sql security definer as $$
  update public.rounds set deadline_at = clock_timestamp() - interval '5 seconds' where id = p_round $$;
create or replace function tests.sr_shop(p_on boolean) returns void language sql security definer as $$
  update app_private.shop_rollout set enabled = p_on $$;
grant execute on all functions in schema tests to authenticated;

insert into public.player_profiles(id, display_name, avatar)
  select tests.sr_uid(i), 'ل' || i, '🦊' from generate_series(1, 5) i;
insert into public.wallets(profile_id) values (tests.sr_uid(1)), (tests.sr_uid(3));
-- 1 owns all six premium stickers, 2 owns nothing and has no wallet row, 3 owns the cat only, 4 never answers, 5 is not in the room.
insert into public.wallet_inventory(profile_id, sku, request_id)
  select tests.sr_uid(1), sku, gen_random_uuid() from public.catalog_items where slot = 'reaction';
insert into public.wallet_inventory(profile_id, sku, request_id) values (tests.sr_uid(3), 'reaction-cat', gen_random_uuid());

set role authenticated;
do $$
declare
  room jsonb; rid uuid; code text; rd uuid; me2 uuid; me1 uuid; v bigint; k text; g text[]; n int := 0;
  all_kinds text[] := array['pro','laugh','doubt','chicken','donkey','croc','cat','frog','rooster'];
  react text := 'select public.set_answer_reaction(%L, %L, %L)';
begin
  perform tests.login(tests.sr_uid(1));
  room := public.create_room('ل1', '🦊'); rid := (room ->> 'room_id')::uuid; code := room ->> 'code'; me1 := (room ->> 'player_id')::uuid;
  perform tests.login(tests.sr_uid(2)); me2 := (public.join_room(code, 'ل2', '🐼') ->> 'player_id')::uuid;
  perform tests.login(tests.sr_uid(3)); perform public.join_room(code, 'ل3', '🐸');
  perform tests.login(tests.sr_uid(4)); perform public.join_room(code, 'ل4', '🐯');
  perform tests.login(tests.sr_uid(1));
  perform public.update_room_settings(rid, 'closest', 2, 60);
  perform public.start_game(rid);
  rd := (public.get_room_snapshot(code) #>> '{round,id}')::uuid;
  perform tests.login(tests.sr_uid(2)); perform public.submit_answer(rd, '10', gen_random_uuid());

  -- The older checks still come first.
  perform tests.login(null);
  perform tests.expect_error(format(react, rd, me2, 'pro'), 'not_authenticated');
  perform tests.login(tests.sr_uid(5));
  perform tests.expect_error(format(react, rd, me2, 'pro'), 'not_a_member');
  perform tests.login(tests.sr_uid(4));
  perform tests.expect_error(format(react, rd, me2, 'pro'), 'invalid_phase');
  perform tests.ok(not (public.get_room_snapshot(code) -> 'round' ? 'live_answers'), 'reactions: a player who has not answered sees and sends nothing');

  perform tests.login(tests.sr_uid(1)); perform public.submit_answer(rd, '20', gen_random_uuid());
  perform tests.login(tests.sr_uid(3)); perform public.submit_answer(rd, '30', gen_random_uuid());

  -- Every kind, worn and not worn, for a player who owns all nine.
  perform tests.login(tests.sr_uid(1));
  foreach g slice 1 in array array[['pro','laugh','doubt'], ['chicken','donkey','croc'], ['cat','frog','rooster'], ['doubt','cat','pro']] loop
    perform tests.sr_wear(tests.sr_uid(1), g[1], g[2], g[3]);
    foreach k in array all_kinds loop
      perform public.set_answer_reaction(rd, me2, null);
      if k = any (g) then
        perform public.set_answer_reaction(rd, me2, k);
        if tests.sr_reactions(rd, me2) <> 'ل1:' || k then raise exception 'FAIL: % was worn but not stored', k; end if;
      else
        v := tests.sr_version(rid);
        perform tests.expect_error(format(react, rd, me2, k), 'sticker_not_equipped');
        if tests.sr_reactions(rd, me2) <> '' or tests.sr_version(rid) <> v then raise exception 'FAIL: rejected % left a trace', k; end if;
      end if;
      n := n + 1;
    end loop;
  end loop;
  perform tests.ok(n = 36, 'reactions: all nine kinds pass when worn and are refused, without a trace, when owned but not worn');
  perform tests.expect_error(format(react, rd, me2, 'bogus'), 'invalid_request');
  perform tests.expect_error(format(react, rd, me1, 'cat'), 'invalid_request');

  -- Defaults, and a real replacement through the public API.
  perform tests.login(tests.sr_uid(2));
  foreach k in array array['pro','laugh','doubt'] loop perform public.set_answer_reaction(rd, me1, k); end loop;
  foreach k in array array['chicken','donkey','croc','cat','frog','rooster'] loop
    perform tests.expect_error(format(react, rd, me1, k), 'not_owned');
  end loop;
  perform tests.ok(tests.sr_reactions(rd, me1) = 'ل2:doubt', 'reactions: a player with no wallet row uses the three defaults and no premium sticker');
  perform tests.login(tests.sr_uid(3));
  perform tests.expect_error(format(react, rd, me2, 'cat'), 'sticker_not_equipped');
  perform public.set_answer_reaction(rd, me2, 'laugh');
  perform public.replace_sticker(2, 'cat', 'laugh');
  perform tests.ok(tests.sr_reactions(rd, me2) = 'ل3:laugh', 'reactions: a reaction already sent survives the replacement');
  v := tests.sr_version(rid);
  perform public.set_answer_reaction(rd, me2, 'laugh');
  perform tests.ok(tests.sr_version(rid) = v, 'reactions: retrying the stored reaction is a no-op, even once unworn');
  -- A screen that still offers the free sticker: refused on another answer, nothing changes.
  perform tests.expect_error(format(react, rd, me1, 'laugh'), 'sticker_not_equipped');
  perform tests.ok(tests.sr_reactions(rd, me1) = 'ل2:doubt', 'reactions: a stale screen cannot send a replaced free sticker');
  perform public.set_answer_reaction(rd, me2, null);
  perform tests.ok(tests.sr_reactions(rd, me2) = '' and tests.sr_version(rid) = v + 1, 'reactions: an unworn reaction can be removed, and the room is notified');
  perform tests.ok(tests.sr_soft(rid) > 0 and tests.sr_soft(rid) < tests.sr_version(rid), 'reactions: they raise soft_version, answers and phases do not');
  perform tests.expect_error(format(react, rd, me2, 'laugh'), 'sticker_not_equipped');
  perform public.set_answer_reaction(rd, me2, 'cat');
  perform public.replace_sticker(2, 'laugh', 'cat');
  perform tests.ok(tests.sr_reactions(rd, me2) = 'ل3:cat', 'reactions: a premium reaction stays after its sticker is put away');

  -- Shop switch off: equipment is unreachable, so the earlier rule (free, or owned) applies.
  perform tests.sr_shop(false);
  perform public.set_answer_reaction(rd, me1, 'cat');
  perform public.set_answer_reaction(rd, me1, 'pro');
  perform tests.expect_error(format(react, rd, me1, 'frog'), 'not_owned');
  perform public.set_answer_reaction(rd, me1, null);
  perform tests.sr_shop(true);
  perform tests.ok(true, 'reactions: with the shop off the previous rule is unchanged');

  -- The same rule on the reveal, until the scores.
  perform tests.sr_deadline(rd);
  perform tests.ok(public.get_room_snapshot(code) #>> '{room,phase}' = 'REVEAL', 'reactions: round revealed');
  perform tests.expect_error(format(react, rd, me1, 'cat'), 'sticker_not_equipped');
  perform public.set_answer_reaction(rd, me1, 'pro');
  perform tests.login(tests.sr_uid(1));
  perform public.set_scoreboard(rd, true);
  perform tests.expect_error(format(react, rd, me2, 'cat'), 'invalid_phase');
  perform tests.expect_error(format(react, rd, me2, null), 'invalid_phase');
  perform tests.ok(true, 'reactions: the reveal follows the same rule and the scores close reactions');
end;
$$;
select tests.login(null);
reset role;
set role anon;
select tests.expect_error('select public.set_answer_reaction(gen_random_uuid(), gen_random_uuid(), null)', 'permission denied');
reset role;
select 'STICKER REACTION TESTS PASSED' as result;
