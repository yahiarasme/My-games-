-- فكّة D01 (#93): owner-only read of the confirmed reward for a finished match.
-- Reads only the caller's own result, frozen participation and settlement decision. It credits,
-- creates and locks nothing, so the results screen can show confirmed amounts only.
create function public.get_match_reward(p_room_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
  result public.player_match_results;
  d app_private.match_reward_decisions;
  e public.wallet_ledger;
  part app_private.match_participation;
begin
  if p_room_id is null then perform app_private.fail('invalid_request'); end if;
  select * into result from public.player_match_results r
    where r.player_id = uid and r.room_id = p_room_id order by r.session_number desc limit 1;
  if not found then return jsonb_build_object('state', 'none'); end if;

  select * into d from app_private.match_reward_decisions x
    where x.profile_id = uid and x.room_id = p_room_id and x.session_number = result.session_number;
  if found then
    if d.ledger_seq is not null then
      select * into e from public.wallet_ledger l where l.profile_id = uid and l.seq = d.ledger_seq;
    end if;
    return jsonb_build_object(
      'state', 'settled', 'session', d.session_number, 'rank', d.rank,
      'base', d.base, 'victory', d.victory, 'welcome', d.welcome,
      'doubleable', d.doubleable, 'total', d.total,
      'receipt_id', e.receipt_id, 'seq', e.seq, 'balance_after', e.balance_after,
      'settled_at', d.decided_at);
  end if;

  select * into part from app_private.match_participation p
    where p.profile_id = uid and p.room_id = p_room_id and p.session_number = result.session_number;
  -- No frozen facts (earning was off) or a failed eligibility test: nothing will ever be paid.
  if not found or not (coalesce(part.bot_free, false) and coalesce(part.human, false) and coalesce(part.submitted, false)) then
    return jsonb_build_object('state', 'ineligible', 'session', result.session_number);
  end if;
  return jsonb_build_object('state', 'pending', 'session', result.session_number);
end;
$$;

revoke all on function public.get_match_reward(uuid) from public, anon;
grant execute on function public.get_match_reward(uuid) to authenticated;
