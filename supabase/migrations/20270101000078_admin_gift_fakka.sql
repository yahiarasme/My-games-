-- Admin gifts of Fakka to a chosen player. Goes through the normal ledger (kind 'correction'), so balances, receipts,
-- reconciliation and the Fakka monitor all see it like any other entry. One gift is capped at 200 and needs a reason.
-- The same request id never gifts twice.

-- Find a player to gift: by name, by email (Google accounts), or by id (or its first characters).
create function public.admin_find_players(p_query text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  q text := btrim(coalesce(p_query, ''));
begin
  perform app_private.require_admin();
  if char_length(q) < 2 then perform app_private.fail('invalid_request'); end if;
  return coalesce((
    select jsonb_agg(r order by r.last_active desc nulls last) from (
      select p.id, p.display_name, p.avatar, p.created_at,
             coalesce(u.is_anonymous, true) as is_guest,
             u.email,
             coalesce(w.balance, 0) as balance,
             (select count(*) from public.player_match_results m where m.player_id = p.id) as matches,
             greatest(p.updated_at, (select max(m.completed_at) from public.player_match_results m where m.player_id = p.id)) as last_active
        from public.player_profiles p
        left join auth.users u on u.id = p.id
        left join public.wallets w on w.profile_id = p.id
       where p.display_name ilike '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
          or u.email ilike '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
          or p.id::text like replace(replace(replace(lower(q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
       order by greatest(p.updated_at, (select max(m.completed_at) from public.player_match_results m where m.player_id = p.id)) desc nulls last
       limit 20
    ) r), '[]'::jsonb);
end;
$$;

create function public.admin_gift_fakka(p_profile uuid, p_amount integer, p_reason text, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  admin_id uuid := app_private.require_admin();
  why text := btrim(coalesce(p_reason, ''));
  e public.wallet_ledger;
  repeat_call boolean;
begin
  if p_amount is null or p_amount < 1 or p_amount > 200 then perform app_private.fail('invalid_amount'); end if;
  if char_length(why) < 3 or char_length(why) > 120 then perform app_private.fail('invalid_request'); end if;
  if p_request_id is null then perform app_private.fail('invalid_request'); end if;
  if not exists (select 1 from public.player_profiles where id = p_profile) then perform app_private.fail('player_not_found'); end if;
  repeat_call := exists (select 1 from public.wallet_ledger where profile_id = p_profile and kind = 'correction'
                          and key = 'admin-gift:' || p_request_id::text);
  e := app_private.post_ledger_entry(
    p_profile, 'correction', 'admin-gift:' || p_request_id::text, p_amount,
    jsonb_build_object('source', 'admin_gift', 'reason', why, 'admin', admin_id),
    0, null, null, null, null, null, null,
    md5(p_profile::text || ':' || p_amount::text || ':' || why));
  if not repeat_call then
    perform app_private.audit('fakka.gift', p_profile::text,
      jsonb_build_object('amount', p_amount, 'reason', why, 'receipt_id', e.receipt_id));
  end if;
  return jsonb_build_object('receipt_id', e.receipt_id, 'balance', e.balance_after, 'amount', e.delta);
end;
$$;

-- Latest gifts, so the admin can see what was sent and to whom.
create function public.admin_list_gifts(p_limit integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  return coalesce((
    select jsonb_agg(g order by g.event_at desc) from (
      select l.receipt_id, l.profile_id, p.display_name, p.avatar, l.delta as amount,
             l.components->>'reason' as reason, l.event_at
        from public.wallet_ledger l
        left join public.player_profiles p on p.id = l.profile_id
       where l.kind = 'correction' and l.components->>'source' = 'admin_gift'
       order by l.event_at desc limit least(greatest(coalesce(p_limit, 30), 1), 100)
    ) g), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_find_players(text), public.admin_gift_fakka(uuid, integer, text, uuid),
  public.admin_list_gifts(integer) from public, anon;
grant execute on function public.admin_find_players(text), public.admin_gift_fakka(uuid, integer, text, uuid),
  public.admin_list_gifts(integer) to authenticated;
