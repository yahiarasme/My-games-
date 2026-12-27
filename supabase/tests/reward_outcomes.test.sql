select tests.ok((select balance=80 and last_seq=1 from public.wallets where profile_id=tests.profile(1))
  and (select doubleable=30 and welcome=50 from app_private.match_reward_decisions
       where profile_id=tests.profile(1)), 'single first win and welcome');
select tests.ok((select balance=140 and last_seq=8 from public.wallets where profile_id=tests.profile(2))
  and (select games_used=5 and wins_used=3 from public.wallet_daily_usage where profile_id=tests.profile(2))
  and (select count(*)=20 and count(*) filter(where total=0)=12
       and bool_and(base=0 and victory=10) filter(where session_number between 6 and 8)
       from app_private.match_reward_decisions where profile_id=tests.profile(2)),
  'independent caps, sixth-game win and twelve terminal zero decisions');
select tests.ok((select count(*)=8 and sum(total)=290 and count(*) filter(where welcome>0)=1
                 from app_private.match_reward_decisions where profile_id=tests.profile(3))
  and not exists(select from app_private.pending_match_rewards), 'one welcome across days');

-- Earlier visible result gets priority. A late earlier result cannot displace it.
select tests.event(4,1,'2026-01-01 21:59:59Z');
select tests.event(4,2,'2026-01-01 21:59:58Z');
select tests.event(4,3,'2026-01-01 22:00:00Z');
select tests.ok((tests.settle(4,1)).session_number=2, 'oldest visible first');
select tests.reconcile_grants();
select tests.ok((tests.settle(4,1)).base=15, 'revisit requested event');
select tests.ok((tests.settle(4,3)).base=20, 'Cairo midnight resets base');
select tests.reconcile_grants();
select tests.event(4,4,'2026-01-01 21:00:00Z');
select tests.ok((tests.settle(4,4)).base=10, 'late arrival takes next original-day slot');
select tests.ok((tests.settle(4,2)).ledger_seq=1 and (tests.settle(4,2)).welcome=50,
                'lost acknowledgement returns original outcome');
select tests.reconcile_grants();

update tests.events set rank=2 where profile_id=tests.profile(4) and session_number=2;
select tests.expect_error('select tests.settle(4,2)', 'request_conflict');
select tests.expect_error('select tests.settle(5,1)', 'invalid_request');
select tests.expect_error('delete from app_private.match_reward_decisions', 'wallet_ledger_immutable');
select tests.reconcile_grants();

set role anon;
select tests.expect_error('select tests.settle(1,1)', 'permission denied');
set role authenticated;
select tests.login(tests.profile(5));
select tests.expect_error('select tests.settle(1,1)', 'permission denied');
select tests.expect_error('select * from app_private.pending_match_rewards', 'permission denied');
select tests.expect_error('select * from app_private.match_reward_decisions', 'permission denied');
select tests.ok(public.get_wallet()->'entries'='[]'::jsonb, 'another profile sees no receipts');
select tests.login(tests.profile(1));
select tests.ok(public.get_wallet()->>'balance'='80', 'owner reads own balance');
reset role;
select tests.reconcile_grants();

-- Even the lower-level poster cannot append a second welcome.
do $$
begin
  begin
    perform app_private.post_ledger_entry(tests.profile(1),'match','other',50,'{"welcome":50}');
    raise exception 'duplicate welcome accepted';
  exception when unique_violation then
    if sqlerrm not like '%wallet_match_welcome_once%' then raise; end if;
  end;
end $$;
select tests.reconcile_grants();
