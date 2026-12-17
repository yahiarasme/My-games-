-- Review a submitted answer independently of its spelling and duplicate group.
-- Passing null for the player is reserved for dismissing still-pending answers.
create or replace function public.review_player_answer(
  p_round_id uuid, p_player_id uuid, p_correct boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  rd public.rounds;
  r public.rooms;
  me public.players;
begin
  perform app_private.require_uid();
  perform app_private.lock_round(p_round_id);
  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = rd.room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if rd.state <> 'REVEAL' or r.phase <> 'REVEAL'
     or r.session_number is distinct from rd.session_number
     or r.current_round_number is distinct from rd.round_number then
    perform app_private.fail('invalid_phase');
  end if;
  if rd.game_type not in ('closest','unique_answer') or p_correct is null
     or (p_player_id is null and p_correct) then
    perform app_private.fail('invalid_request');
  end if;

  update public.round_scores sc
     set points = case when rd.is_final then
                         (sc.detail ->> 'stake')::int * (case when p_correct then 1 else -1 end)
                       when p_correct then coalesce(sc.point_pick, 1) else 0 end,
         detail = sc.detail || jsonb_build_object(
           'individual_review', true, 'source', 'host',
           'status', case when p_correct then 'accepted' else 'rejected' end,
           'same_count', case when p_correct then 1 else 0 end)
   where sc.round_id = rd.id and sc.player_id = any(rd.eligible_player_ids)
     and (sc.player_id = p_player_id or (p_player_id is null and sc.detail ->> 'status' = 'unknown'))
     and exists (select 1 from public.submissions s
                  where s.round_id = rd.id and s.player_id = sc.player_id);
  if not found then perform app_private.fail('invalid_request'); end if;

  insert into public.activity_logs (room_id, round_id, player_id, action, detail)
  values (rd.room_id, rd.id, me.id, 'answer.player_review',
          jsonb_build_object('target', p_player_id, 'correct', p_correct));
  perform app_private.bump(rd.room_id);
end;
$$;
revoke all on function public.review_player_answer(uuid, uuid, boolean) from public, anon;
grant execute on function public.review_player_answer(uuid, uuid, boolean) to authenticated;

-- Earlier clients can still request a group review. Keep individual decisions intact.
create or replace function app_private.rescore_unique(p_round public.rounds)
returns void language plpgsql security definer set search_path = '' as $$
declare
  overrides public.round_scores[];
begin
  select array_agg(sc) into overrides from public.round_scores sc
    where sc.round_id = p_round.id and sc.detail @> '{"individual_review":true}';
  delete from public.round_scores where round_id = p_round.id;
  perform app_private.score_unique(p_round);
  update public.round_scores sc set points = o.points, detail = o.detail
    from unnest(overrides) o where sc.round_id = p_round.id and sc.player_id = o.player_id;
end;
$$;
