-- «اعزم صاحب اللعبة». Run with scripts/test-db.sh (after engine.test.sql, which creates tests.*).
\set ON_ERROR_STOP 1
set client_min_messages = notice;
begin;
insert into public.player_profiles(id, display_name, avatar) values
  ('b6000000-0000-0000-0000-0000000000b6','مشرف','🦊'),('b7000000-0000-0000-0000-0000000000b7','سيد','🐼'),('b8000000-0000-0000-0000-0000000000b8','هدى','🐸');
insert into app_private.admins(user_id, email) values ('b6000000-0000-0000-0000-0000000000b6', 'support-admin@example.com');
set role authenticated;

select tests.login('b7000000-0000-0000-0000-0000000000b7');
select tests.ok(public.get_support() = '{"enabled": false, "thanks": null}'::jsonb, 'support: off by default and says nothing more');
select tests.expect_error($$select public.send_support(gen_random_uuid(), 'tea')$$, 'support_disabled');
select tests.expect_error($$select public.admin_support()$$, 'admin_only');
select tests.expect_error($$select public.admin_save_support(true, 'x', 1)$$, 'admin_only');
select tests.expect_error($$select public.admin_decide_support(gen_random_uuid(), true)$$, 'admin_only');

select tests.login('b6000000-0000-0000-0000-0000000000b6');
select tests.expect_error($$select public.admin_save_support(true, '  ', null)$$, 'invalid_request');
select tests.expect_error($$select public.admin_save_support(true, 'owner@instapay', 0)$$, 'invalid_request');
select public.admin_save_support(true, ' owner@instapay ', 1500);

select tests.login('b7000000-0000-0000-0000-0000000000b7');
select tests.ok((select s->>'pay_to' = 'owner@instapay' and (s->>'raised')::int = 0 and s->'treats'->3->>'amount' = '1000'
  from public.get_support() s), 'support: on, with the details, the prices and nothing raised');
select tests.expect_error($$select public.send_support(gen_random_uuid(), 'foul')$$, 'invalid_request');
select public.send_support('d0000000-0000-0000-0000-000000000001', 'koshary');
select public.send_support('d0000000-0000-0000-0000-000000000001', 'koshary');
select tests.ok((public.get_support()->>'pending')::int = 1, 'support: a retry is one transfer');
select tests.expect_error($$select public.send_support('d0000000-0000-0000-0000-000000000001', 'calf')$$, 'request_conflict');
select tests.ok((select (s->>'raised')::int = 0 and s->'thanks' = 'null'::jsonb from public.get_support() s), 'support: an unconfirmed transfer is not counted or thanked');
select public.send_support('d0000000-0000-0000-0000-000000000002', 'tea');
select public.send_support('d0000000-0000-0000-0000-000000000003', 'tea');
select tests.expect_error($$select public.send_support('d0000000-0000-0000-0000-000000000004', 'tea')$$, 'support_pending');

select tests.login('b8000000-0000-0000-0000-0000000000b8');
select tests.expect_error($$select public.send_support('d0000000-0000-0000-0000-000000000001', 'koshary')$$, 'request_conflict');

select tests.login('b6000000-0000-0000-0000-0000000000b6');
select tests.ok(jsonb_array_length(public.admin_support()->'transfers') = 3, 'support: admin sees the transfers');
select tests.expect_error($$select public.admin_decide_support(gen_random_uuid(), true)$$, 'not_found');
select public.admin_decide_support('d0000000-0000-0000-0000-000000000001', true);
select public.admin_decide_support('d0000000-0000-0000-0000-000000000002', true);
select public.admin_decide_support('d0000000-0000-0000-0000-000000000003', false);

select tests.login('b8000000-0000-0000-0000-0000000000b8');
select public.ack_support_thanks('d0000000-0000-0000-0000-000000000001');
select tests.ok((select (s->>'raised')::int = 140 and (s->>'supporters')::int = 1 and s->'thanks' = 'null'::jsonb
  from public.get_support() s), 'support: confirmed money counts once per player, and only its owner is thanked');

select tests.login('b7000000-0000-0000-0000-0000000000b7');
select tests.ok(public.get_support()->'thanks'->>'treat' = 'koshary', 'support: the owner is thanked, and nobody else can dismiss it');
select public.ack_support_thanks('d0000000-0000-0000-0000-000000000001');
select tests.ok(public.get_support()->'thanks'->>'treat' = 'tea', 'support: then the next treat');

select tests.login('b6000000-0000-0000-0000-0000000000b6');
select public.admin_decide_support('d0000000-0000-0000-0000-000000000002', false);
select tests.ok((public.admin_support()->>'raised')::int = 100, 'support: a corrected decision leaves the total');
reset role;
update app_private.support_transfers set created_at = now() - interval '40 days' where id = 'd0000000-0000-0000-0000-000000000001';
select tests.ok((select raised from app_private.support_month()) = 0, 'support: last month is not counted');
select tests.ok(not exists (select 1 from public.wallet_ledger where profile_id = 'b7000000-0000-0000-0000-0000000000b7')
  and not exists (select 1 from public.wallet_inventory where profile_id = 'b7000000-0000-0000-0000-0000000000b7'), 'support: gives no Fakka and no item');
delete from public.player_profiles where id = 'b7000000-0000-0000-0000-0000000000b7';
select tests.ok((select count(*) from app_private.support_transfers where profile_id is null) = 3, 'support: a deleted player leaves the amounts only');
rollback;
