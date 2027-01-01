-- Players can delete their own signed-in (Google) account (owner request, 2027-01-01).
-- Use case: Google was linked to the wrong game account. Deleting that account frees the
-- Google email so it can be linked to the right one. Guests and admins cannot use it.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
begin
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true) then perform app_private.fail('guest_account'); end if;
  if exists (select 1 from app_private.admins a where a.user_id = uid) then perform app_private.fail('admin_account'); end if;

  if exists (
    select 1 from public.players p join public.rooms r on r.id = p.room_id
     where p.auth_user_id = uid and p.status = 'active' and r.phase not in ('FINISHED', 'EXPIRED')
  ) then perform app_private.fail('leave_room_first'); end if;

  delete from public.players where auth_user_id = uid;
  delete from public.join_attempts where auth_user_id = uid;
  delete from public.sticker_equipped where profile_id = uid;
  delete from public.wallet_equipped where profile_id = uid;
  delete from public.wallet_inventory where profile_id = uid;
  delete from public.wallet_daily_usage where profile_id = uid;
  delete from public.wallet_ledger where profile_id = uid;
  delete from public.wallets where profile_id = uid;
  delete from public.player_match_results where player_id = uid;
  delete from public.player_profiles where id = uid;
  -- Removes the Google identity and every session of this account.
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
