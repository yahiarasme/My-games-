-- Player error log. Run with scripts/test-db.sh (after engine.test.sql, which creates tests.*).
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

\set admin '''aaaaaaaa-1111-1111-1111-111111111111'''
\set p1 '''bbbbbbbb-2222-2222-2222-222222222222'''
\set p2 '''cccccccc-3333-3333-3333-333333333333'''

create or replace function tests.as_user(p_uid uuid, p_anon boolean default false, p_email text default null)
returns void language sql as $$
  select set_config('request.jwt.claim.sub', '', false),
         set_config('request.jwt.claims',
           json_build_object('sub', p_uid, 'role', 'authenticated', 'is_anonymous', p_anon, 'email', p_email)::text, false);
$$;
grant execute on function tests.as_user(uuid, boolean, text) to authenticated;
insert into app_private.admins (user_id, email) values (:admin, 'owner@example.com') on conflict do nothing;
set role authenticated;

-- Players report; repeats of one error are one row, counted per hit and per player.
select tests.as_user(:p1, true);
select public.log_client_error('abc123', 'window', 'x is undefined', 'stack', '/room/ABCD', 'b1', 'UA');
select public.log_client_error('abc123', 'window', 'x is undefined', 'stack', '/room/ABCD', 'b1', 'UA');
select tests.as_user(:p2, true);
select public.log_client_error('abc123', 'window', 'x is undefined', 'stack', '/room/ABCD', 'b1', 'UA');
-- Bad reports are dropped, never raised.
select public.log_client_error('x', 'window', 'too short');
select public.log_client_error('abc999', 'nonsense', 'bad source');
select public.log_client_error(null, 'window', 'null');

-- Players cannot read the log or resolve anything.
select tests.expect_error($$select public.admin_client_errors(7)$$, 'admin_only');
select tests.expect_error($$select public.admin_resolve_client_error('abc123')$$, 'admin_only');
select tests.expect_error($$select * from app_private.client_errors$$, 'permission denied');

select tests.as_user(:admin, false, 'owner@example.com');
select tests.ok(jsonb_array_length(public.admin_client_errors(7) -> 'errors') = 1, 'one kind of error, bad reports dropped');
select tests.ok((public.admin_client_errors(7) -> 'errors' -> 0 ->> 'hits')::int = 3, 'three hits');
select tests.ok((public.admin_client_errors(7) -> 'errors' -> 0 ->> 'players')::int = 2, 'two players');
select tests.ok(public.admin_client_errors(7)::text not like '%bbbbbbbb%', 'no player id in the admin view');

-- Resolve, and it re-opens when it happens again.
select public.admin_resolve_client_error('abc123');
select tests.ok((public.admin_client_errors(7) -> 'errors' -> 0 ->> 'resolved')::boolean, 'resolved');
select tests.as_user(:p1, true);
select public.log_client_error('abc123', 'window', 'x is undefined');
select tests.as_user(:admin, false, 'owner@example.com');
select tests.ok(not (public.admin_client_errors(7) -> 'errors' -> 0 ->> 'resolved')::boolean, 'a new hit re-opens it');

-- Flood guard: at most 120 reports a minute.
reset role;
update app_private.client_error_budget set n = 120;
set role authenticated;
select tests.as_user(:p1, true);
select public.log_client_error('flood1', 'api', 'over budget');
select tests.as_user(:admin, false, 'owner@example.com');
select tests.ok(jsonb_array_length(public.admin_client_errors(7) -> 'errors') = 1, 'over the minute budget is dropped');

-- Purge removes old rows.
reset role;
update app_private.client_errors set last_at = now() - interval '31 days';
select app_private.purge_client_errors();
select tests.ok((select count(*) from app_private.client_errors) = 0, 'old errors are purged');
select 'client_errors tests PASSED';
