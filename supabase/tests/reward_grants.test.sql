-- Disposable database only. Simulate the future immutable eligibility view.
create table tests.events (like app_private.eligible_match_rewards);
alter table tests.events add primary key (profile_id, room_id, session_number);
create function tests.profile(n integer) returns uuid language sql immutable as $$
  select ('a8500000-0000-0000-0000-' || lpad(n::text,12,'0'))::uuid
$$;
insert into public.player_profiles(id,display_name,avatar)
  select tests.profile(i),'test','x' from generate_series(1,5) i;

create function tests.event(p integer, s integer, t timestamptz, r integer default 1)
returns void language sql as $$
  insert into tests.events values (tests.profile(p), tests.profile(99), s, t, r, 'fakka-v1', tests.profile(98))
$$;
create function tests.settle(p integer, s integer) returns app_private.match_reward_decisions
language sql as $$
  select app_private.settle_match_reward(tests.profile(p),tests.profile(99),s)
$$;

select tests.event(1,1,'2026-01-01 12:00Z');
select tests.expect_error('select tests.settle(1,1)', 'invalid_request');
create or replace view app_private.eligible_match_rewards as select * from tests.events;

-- Reconcile every prefix, paid/zero decisions, owner, time, components and counters.
create function tests.reconcile_grants() returns void language plpgsql as $$
begin
  if exists (select from app_private.reconcile_wallets())
    or exists (
      select from app_private.match_reward_decisions d
      left join public.wallet_ledger l on l.profile_id=d.profile_id
        and l.kind='match' and l.key=d.room_id::text || ':' || d.session_number
      where (d.total=0) <> (l.seq is null) or (d.total>0 and
        (l.seq,l.delta,l.day,l.event_at,l.policy_version,l.doubleable,l.components)
        is distinct from (d.ledger_seq,d.total,d.day,d.completed_at,d.policy_version,d.doubleable,
          jsonb_build_object('base',d.base,'win',d.victory,'welcome',d.welcome))))
    or exists (
      select from public.wallet_ledger l
      left join app_private.match_reward_decisions d
        on d.profile_id=l.profile_id and d.ledger_seq=l.seq
      where l.profile_id::text like 'a8500000-%' and l.kind='match' and d.profile_id is null)
    or exists (
      select from public.wallet_daily_usage u
      left join app_private.match_reward_decisions d using(profile_id,day)
      where u.profile_id::text like 'a8500000-%'
      group by u.profile_id,u.day,u.games_used,u.wins_used
      having u.games_used <> count(*) filter(where d.base>0)
          or u.wins_used <> count(*) filter(where d.victory>0))
  then raise exception 'grant reconciliation failed'; end if;
end $$;

-- Fail after each write, including AFTER the ledger trigger updates the wallet.
create function tests.interrupt_grant() returns trigger language plpgsql as $$
begin raise exception 'interrupted'; end $$;
do $$
declare target text;
begin
  foreach target in array array['insert on public.wallets','insert on public.wallet_daily_usage',
    'update on public.wallet_daily_usage','insert on app_private.match_reward_decisions',
    'update on public.wallets','insert on public.wallet_ledger']
  loop
    execute 'create trigger zz_interrupt after ' || target ||
            ' for each row execute function tests.interrupt_grant()';
    perform tests.expect_error('select tests.settle(1,1)', 'interrupted');
    execute 'drop trigger zz_interrupt on ' || split_part(target,' on ',2);
    perform tests.ok(not exists(select from public.wallets where profile_id=tests.profile(1))
      and not exists(select from public.wallet_daily_usage where profile_id=tests.profile(1))
      and exists(select from app_private.pending_match_rewards where profile_id=tests.profile(1)),
      'rollback and rediscovery after ' || target);
    perform tests.reconcile_grants();
  end loop;
end $$;

-- First five losses, sixth win, then two more paid wins and twelve capped results.
select tests.event(2,i,'2026-01-01 12:00Z',case when i<=5 then 2 else 1 end)
  from generate_series(20,1,-1) i;
-- Independent dates race for the same welcome.
select tests.event(3,i,'2026-01-01 12:00Z'::timestamptz + i*interval '1 day')
  from generate_series(1,8) i;
