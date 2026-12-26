call app_private.deliver_match_rewards();
select profile_id as guest from app_private.match_participation limit 1 \gset
select case when count(distinct app_private.cairo_day(completed_at))=1 then 105 else 110 end as expected
from app_private.match_participation where profile_id=:'guest' \gset
set role authenticated;
select tests.login(:'guest');
set request.jwt.claims='{"is_anonymous":false,"app_metadata":{"provider":"google"}}';
select tests.ok((public.get_wallet()->>'balance')::int=:expected,'same UUID after linking, first win plus replay');
reset role;
select tests.ok((select count(*)=2 and sum(welcome)=50 and sum(victory)=20
  from app_private.match_reward_decisions where profile_id=:'guest')
  and not exists(select from app_private.pending_match_rewards)
  and not exists(select from app_private.reconcile_wallets()),'six workers and lost acknowledgement');

-- A real removal during ANSWERING mutates the eligibility list. Accepted
-- submissions remain valid after explicit rejoin. Network loss alone is harmless.
update app_private.match_rollout set earning=true;
do $$
declare
  host_id uuid := gen_random_uuid();
  returning_id uuid := gen_random_uuid();
  removed_id uuid := gen_random_uuid();
  info jsonb;
  game uuid;
  member uuid;
  gone uuid;
  rd uuid;
begin
  perform tests.login(host_id);
  info := public.create_room('هند','🦊');
  game := (info->>'room_id')::uuid;
  perform tests.login(returning_id);
  member := (public.join_room(info->>'code','عمر','🐼')->>'player_id')::uuid;
  perform tests.login(removed_id);
  gone := (public.join_room(info->>'code','سارة','🐸')->>'player_id')::uuid;
  perform tests.login(host_id);
  perform public.update_room_settings(game,'closest',1,60);
  perform public.start_game(game);
  select id into strict rd from public.rounds where room_id=game;
  perform tests.login(returning_id);
  perform public.submit_answer(rd,'100',gen_random_uuid(),1);
  perform tests.login(removed_id);
  perform public.submit_answer(rd,'100',gen_random_uuid(),1);
  perform tests.login(host_id);
  perform public.remove_player(game,member);
  perform public.remove_player(game,gone);
  perform tests.login(returning_id);
  perform public.join_room(info->>'code','عمر','🐼');
  update public.players set last_seen_at=now()-interval '2 hours' where id=member;
  perform tests.login(host_id);
  perform public.submit_answer(rd,'100',gen_random_uuid(),1);
  update public.rooms set phase='FINISHED' where id=game;
  perform tests.ok((select count(*)=2 and bool_and(profile_id in (host_id,returning_id))
    from app_private.pending_match_rewards where room_id=game),
    'accepted before removal, rejoined and offline, still removed excluded');
end $$;
call app_private.deliver_match_rewards();

-- Known final reveal fixtures exercise the real next_round -> FINISHED trigger
-- across all five games. Separate scorer suites cover how these totals arise.
create function tests.finish_final(kind text, owner_id uuid, negative boolean, mixed boolean default false)
returns uuid language plpgsql as $$
declare
  game uuid;
  rd uuid;
begin
  perform tests.login(owner_id);
  game := (public.create_room('هند','🦊')->>'room_id')::uuid;
  update public.rooms set game_type=kind, phase='REVEAL', session_number=1,
    current_round_number=1 where id=game;
  insert into public.players(room_id,auth_user_id,display_name,avatar,is_bot)
    values (game,gen_random_uuid(),'second','tea',false),
           (game,gen_random_uuid(),'watch','tea',false);
  if mixed then
    insert into public.players(room_id,auth_user_id,display_name,avatar,is_bot)
      values (game,gen_random_uuid(),'bot','tea',true);
  end if;
  insert into public.rounds(room_id,session_number,round_number,question_id,game_type,
    question_snapshot,answer_snapshot,state,deadline_at,eligible_player_ids,is_final)
    select game,1,1,(select id from public.questions limit 1),kind,'{}','{}','REVEAL',now(),
      array_agg(id),true from public.players where room_id=game and display_name<>'watch'
    returning id into rd;
  insert into public.submissions(round_id,player_id,idempotency_key,raw_answer)
    select rd,id,gen_random_uuid(),'test' from public.players where room_id=game and display_name<>'watch';
  insert into public.round_scores(round_id,player_id,points)
    select rd,player_id,case when negative then -5 else 0 end from public.submissions where round_id=rd;
  perform public.next_round(game);
  return game;
end $$;

-- Simulate two stored transaction timestamps across winter Cairo midnight.
-- Only the disposable database clock fixtures bypass automatic interval rotation.
alter table app_private.match_rollout disable trigger rotate_match_interval;
update app_private.match_rollout set starts_at='2025-12-01Z';
alter table app_private.match_rollout enable trigger rotate_match_interval;
select gen_random_uuid() as owner_id \gset
alter table public.player_match_results alter completed_at set default '2026-01-01 21:59:59Z';
select tests.finish_final('closest',:'owner_id',true);
alter table public.player_match_results alter completed_at set default '2026-01-01 22:00:00Z';
select tests.finish_final('unique_answer',:'owner_id',false);
alter table public.player_match_results alter completed_at set default now();
select tests.finish_final(kind,gen_random_uuid(),false)
  from unnest(array['majority','common','who_am_i']) kind;
select tests.ok((select count(*)=10 and count(distinct game_type)=5
    and count(*) filter(where e.rank=1)=8
    from app_private.pending_match_rewards e join public.player_match_results f
      on (f.room_id,f.session_number,f.player_id)=(e.room_id,e.session_number,e.profile_id))
  and (select count(*) filter(where not human and submitted)=0
    and count(*) filter(where human and not submitted)=5 from app_private.match_participation),
  'five games, final-only participants, tied humans, no spectator promotion or bot credit');
select tests.expect_error('delete from app_private.match_participation','wallet_ledger_immutable');

-- Sequences survive rollback. Exhaust four transient attempts on the first
-- delivery. Other events must still settle and the next scan must recover it.
create sequence tests.attempts;
create function tests.deadlock() returns trigger language plpgsql as $$
begin
  if nextval('tests.attempts') <= 4 then raise sqlstate '40P01'; end if;
  return new;
end $$;
create trigger transient before insert on app_private.match_reward_decisions for each row execute function tests.deadlock();
call app_private.deliver_match_rewards();
select tests.ok((select count(*)=1 from app_private.pending_match_rewards)
  and (select last_value=13 from tests.attempts),'bounded retries and forward progress');
drop trigger transient on app_private.match_reward_decisions;
call app_private.deliver_match_rewards();
select tests.ok((select count(*)=2 and count(distinct day)=2 and min(base)=20
  and sum(welcome)=50 and sum(victory)=10 and bool_and(day=app_private.cairo_day(completed_at))
  from app_private.match_reward_decisions where profile_id=:'owner_id')
  and (select count(*)=8 from app_private.match_reward_decisions
       where rank=1 and victory=10 and room_id in
         (select room_id from app_private.match_participation where human and not submitted))
  and not exists(select from app_private.pending_match_rewards)
  and not exists(select from app_private.reconcile_wallets()),
  'original Cairo days, tied wins and delayed settlement');

-- A uniqueness error without a matching terminal binding is never success.
select tests.finish_closest(gen_random_uuid());
create function tests.conflict() returns trigger language plpgsql as $$
begin raise unique_violation; end $$;
create trigger conflict before insert on app_private.match_reward_decisions
  for each row execute function tests.conflict();
call app_private.deliver_match_rewards();
select tests.ok((select count(*)=1 from app_private.pending_match_rewards),'unrelated conflict stays pending');
drop trigger conflict on app_private.match_reward_decisions;
call app_private.deliver_match_rewards();
select tests.ok(not exists(select from app_private.pending_match_rewards)
  and not exists(select from app_private.reconcile_wallets()),'recovered from unrelated conflict');

-- No human or bot receives any component, even after cleanup. A bot removed
-- before answering still counts, but its removed membership on replay does not.
select gen_random_uuid() as newcomer \gset
select tests.finish_final(kind,gen_random_uuid(),false,true)
from unnest(array['closest','unique_answer','majority','common','who_am_i']) kind;
select tests.login(:'newcomer');
select public.create_room('هند','🦊')->>'room_id' as mixed_room \gset
select public.update_room_settings(:'mixed_room','closest',1,60);
insert into public.players(room_id,auth_user_id,display_name,avatar,is_bot)
values (:'mixed_room',gen_random_uuid(),'bot','tea',true) returning id as bot_id \gset
select public.start_game(:'mixed_room');
select public.remove_player(:'mixed_room',:'bot_id');
select public.submit_answer(id,'100',gen_random_uuid(),1) from public.rounds where room_id=:'mixed_room';
update public.rooms set phase='FINISHED' where id=:'mixed_room';
update public.rooms set expires_at=now()-interval '9 days'
  where id in (select room_id from app_private.match_participation where not bot_free)
    and id<>:'mixed_room';
select app_private.cleanup_rooms();
call app_private.deliver_match_rewards();
select tests.ok((select count(distinct room_id)=6 from app_private.match_participation
                 where human and submitted and not bot_free)
  and not exists(select from app_private.eligible_match_rewards e join app_private.match_participation m
                 using(room_id,session_number,profile_id) where not m.bot_free)
  and not exists(select from public.wallets where profile_id=:'newcomer')
  and not exists(select from public.wallet_daily_usage where profile_id=:'newcomer'),
  'all mixed sessions excluded, including removal before bot answers, no welcome or limits used');
select tests.finish_closest(:'newcomer',:'mixed_room');
call app_private.deliver_match_rewards();
select tests.ok((select count(*)=1 and min(session_number)=2 and min(total)=80 and min(welcome)=50
  from app_private.match_reward_decisions where profile_id=:'newcomer')
  and not exists(select from app_private.reconcile_wallets()),'clean replay still earns first welcome');
