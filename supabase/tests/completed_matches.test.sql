-- Run in the independent A05 test database only.
select tests.ok((select not earning and not dispatch from app_private.match_rollout)
  and not has_function_privilege('authenticated','app_private.deliver_match_rewards()','execute')
  and not has_function_privilege('anon','app_private.deliver_match_rewards()','execute')
  and not has_table_privilege('authenticated','app_private.match_rollout','update')
  and not has_table_privilege('authenticated','app_private.match_participation','select'),
  'disabled, private capture and dispatch');

-- Play one real regular round, then force the missing-final fallback.
create function tests.finish_closest(host_id uuid, replay_room uuid default null)
returns uuid language plpgsql as $$
declare
  game uuid := replay_room;
  rd public.rounds;
  available uuid[];
begin
  perform tests.login(host_id);
  if game is null then
    game := (public.create_room('هند','🦊')->>'room_id')::uuid;
    perform public.update_room_settings(game,'closest',1,60);
  else
    perform public.play_again(game);
  end if;
  perform public.start_game(game);
  select * into strict rd from public.rounds where room_id=game and state='ANSWERING';
  perform public.submit_answer(rd.id,'100',gen_random_uuid(),1);
  select array_agg(id) into available from public.questions where game_type='closest' and status='published';
  update public.questions set status='draft' where id=any(available);
  perform public.next_round(game);
  update public.questions set status='published' where id=any(available);
  perform tests.ok((select phase='FINISHED' from public.rooms where id=game),'fallback finished');
  return game;
end $$;

select gen_random_uuid() as guest \gset
select tests.finish_closest(:'guest') as game \gset
-- The transaction began before launch even though its result is inserted later.
begin;
update app_private.match_rollout set earning=true;
select tests.finish_closest(:'guest',:'game');
commit;
select tests.ok(not exists(select from app_private.match_participation),'no prelaunch or disabled backfill');

create function tests.outage() returns trigger language plpgsql as $$
begin raise exception 'unavailable'; end $$;
create trigger unavailable before insert on public.wallets for each row execute function tests.outage();
set request.jwt.claims='{"is_anonymous":true}';
select tests.finish_closest(:'guest',:'game');
select tests.login(:'guest');
select code from public.rooms where id=:'game' \gset
select public.get_room_snapshot(:'code');
select public.join_room(:'code','هند','🦊');
select public.get_room_snapshot(:'code');
update public.rooms set phase='FINISHED' where id=:'game';
update app_private.match_rollout set earning=false;
select tests.finish_closest(:'guest',:'game');
update app_private.match_rollout set earning=true;
select tests.finish_closest(:'guest',:'game');
update app_private.match_rollout set earning=false;
call app_private.deliver_match_rewards();
select tests.ok((select array_agg(session_number order by session_number)=array[3,5]
  and count(distinct interval_id)=2 from app_private.pending_match_rewards)
  and (select count(*)=5 from public.player_match_results where room_id=:'game'),
  'replay, refresh, reconnect, closed interval and paused dispatch');
update app_private.match_rollout set dispatch=true;
call app_private.deliver_match_rewards();
select tests.ok(not exists(select from public.wallets where profile_id=:'guest')
  and (select count(*)=2 from app_private.pending_match_rewards),'outage preserves pending results');
update public.rooms set expires_at=now()-interval '9 days' where id=:'game';
select app_private.cleanup_rooms();
select tests.ok(not exists(select from public.rooms where id=:'game')
  and (select count(*)=2 from app_private.pending_match_rewards),'pending after cleanup');
drop trigger unavailable on public.wallets;
