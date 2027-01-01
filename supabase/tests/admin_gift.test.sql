-- Admin Fakka gifts. Run with scripts/test-db.sh (after engine.test.sql, which creates tests.*).
\set ON_ERROR_STOP 1
set client_min_messages = notice;
begin;
\set adm '''a6000000-0000-0000-0000-0000000000a6'''
\set plr '''a7000000-0000-0000-0000-0000000000a7'''
\set rnd '''a8000000-0000-0000-0000-0000000000a8'''
insert into public.player_profiles(id, display_name, avatar) values (:adm,'مشرف','🦊'),(:plr,'هدى-جيفت','🐼'),(:rnd,'عابر','🐸');
insert into app_private.admins(user_id, email) values (:adm, 'gift-admin@example.com');

select tests.login(:plr);
select tests.expect_error($$select public.admin_gift_fakka('a7000000-0000-0000-0000-0000000000a7', 10, 'test', gen_random_uuid())$$, 'admin_only');
select tests.expect_error($$select public.admin_find_players('هدى-جيفت')$$, 'admin_only');

select tests.login(:adm);
select tests.ok(jsonb_array_length(public.admin_find_players('جيفت')) = 1, 'find by name');
select tests.ok(jsonb_array_length(public.admin_find_players('a7000000')) = 1, 'find by id prefix');
select tests.ok(jsonb_array_length(public.admin_find_players('%%')) = 0, 'wildcards are literal');
select tests.expect_error($$select public.admin_gift_fakka('a7000000-0000-0000-0000-0000000000a7', 0, 'سبب', gen_random_uuid())$$, 'invalid_amount');
select tests.expect_error($$select public.admin_gift_fakka('a7000000-0000-0000-0000-0000000000a7', 201, 'سبب', gen_random_uuid())$$, 'invalid_amount');
select tests.expect_error($$select public.admin_gift_fakka('a7000000-0000-0000-0000-0000000000a7', 10, ' ', gen_random_uuid())$$, 'invalid_request');
select tests.expect_error($$select public.admin_gift_fakka(gen_random_uuid(), 10, 'سبب', gen_random_uuid())$$, 'player_not_found');

select public.admin_gift_fakka(:plr, 50, 'تعويض مشكلة', 'c0000000-0000-0000-0000-000000000001') as g \gset
select tests.ok((:'g'::jsonb->>'balance')::int = 50, 'gift credits the wallet');
select public.admin_gift_fakka(:plr, 50, 'تعويض مشكلة', 'c0000000-0000-0000-0000-000000000001') as g2 \gset
select tests.ok((:'g2'::jsonb->>'balance')::int = 50, 'same request id never gifts twice');
select tests.expect_error($$select public.admin_gift_fakka('a7000000-0000-0000-0000-0000000000a7', 60, 'تعويض مشكلة', 'c0000000-0000-0000-0000-000000000001')$$, 'request_conflict');
select tests.ok((select balance from public.wallets where profile_id = :plr) = 50, 'wallet total is one gift');
select tests.ok((select count(*) from app_private.reconcile_wallets()) = 0, 'reconciliation clean');
select tests.ok((select count(*) from app_private.fakka_findings()) = 0, 'monitor raises nothing');
select tests.ok((select count(*) from app_private.admin_audit where action = 'fakka.gift') = 1, 'audited once');
select tests.ok(jsonb_array_length(public.admin_list_gifts()) = 1, 'listed');
select tests.login(:plr);
select tests.ok((public.get_wallet()->'entries'->0->>'kind') = 'correction', 'player sees it in history');
rollback;
