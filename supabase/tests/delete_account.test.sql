-- Delete own account (migration 080). Run with scripts/test-db.sh.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
reset role;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.del_login(p_uid uuid, p_anon boolean) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_uid::text, false),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'is_anonymous', p_anon)::text, false) $$;

create or replace function tests.del_expect(p_sql text, p_code text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    if sqlerrm not like p_code || '%' then raise exception 'FAIL: expected "%", got "%"', p_code, sqlerrm; end if;
    return;
  end;
  raise exception 'FAIL: expected "%" but succeeded', p_code;
end $$;

do $$
declare
  g uuid := 'd0000000-0000-0000-0000-000000000001';
  a uuid := 'd0000000-0000-0000-0000-000000000002';
  adm uuid := 'd0000000-0000-0000-0000-000000000003';
  room jsonb; n int;
begin
  insert into auth.users (id, email, is_anonymous) values (g, null, true), (a, 'a@example.com', false), (adm, 'adm@example.com', false);
  insert into app_private.admins (user_id, email) values (adm, 'adm@example.com');
  insert into public.player_profiles (id, display_name, avatar) values (g, 'ضيف', 'cream'), (a, 'حساب', 'cream'), (adm, 'أدمن', 'cream');
  grant execute on function tests.del_login(uuid, boolean) to authenticated;
  grant execute on function tests.del_expect(text, text) to authenticated;
end $$;

set role authenticated;
do $$
declare
  g uuid := 'd0000000-0000-0000-0000-000000000001';
  a uuid := 'd0000000-0000-0000-0000-000000000002';
  adm uuid := 'd0000000-0000-0000-0000-000000000003';
  room jsonb;
begin
  perform tests.del_login(g, true);
  perform tests.del_expect('select public.delete_my_account()', 'guest_account');
  perform tests.del_login(adm, false);
  perform tests.del_expect('select public.delete_my_account()', 'admin_account');

  -- Inside a live room: must leave first.
  perform tests.del_login(a, false);
  room := public.create_room('حساب', 'cream');
  perform tests.del_expect('select public.delete_my_account()', 'leave_room_first');

  -- Once the room is over, deletion works and everything of the account is gone.
  reset role;
  update public.rooms set phase = 'FINISHED' where id = (room ->> 'room_id')::uuid;
  set role authenticated;
  perform tests.del_login(a, false);
  perform public.delete_my_account();
  reset role;
  if exists (select 1 from auth.users where id = a) then raise exception 'FAIL: auth user still there'; end if;
  if exists (select 1 from public.player_profiles where id = a) then raise exception 'FAIL: profile still there'; end if;
  if exists (select 1 from public.players where auth_user_id = a) then raise exception 'FAIL: player rows still there'; end if;
  if not exists (select 1 from auth.users where id = g) or not exists (select 1 from auth.users where id = adm) then
    raise exception 'FAIL: other accounts were touched';
  end if;
  raise notice 'delete account: ok';
end $$;
reset role;
select 'DELETE ACCOUNT PASSED';
