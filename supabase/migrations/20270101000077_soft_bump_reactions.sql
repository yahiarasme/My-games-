-- Answers and questions come first. A sticker reaction is state too, so it still raises rooms.state_version, but it
-- also raises rooms.soft_version. A phone tells the two apart from the Realtime row: state_version - soft_version only
-- moves for a "hard" change (answer, phase, scores, members), and those refetch at once. A soft-only change is batched
-- on the phone and refetched a little later, so a burst of stickers cannot queue in front of someone's answer.
-- Old phones that do not know soft_version simply refetch on every change, as before.
-- set_answer_reaction is migration 063 with the bump line changed.
alter table public.rooms add column if not exists soft_version bigint not null default 0;

create or replace function app_private.bump_soft(p_room_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.rooms
     set state_version = state_version + 1,
         soft_version = soft_version + 1,
         updated_at = now(),
         expires_at = now() + interval '15 minutes'
   where id = p_room_id;
$$;
revoke all on function app_private.bump_soft(uuid) from public, anon, authenticated;

create or replace function public.set_answer_reaction(p_round_id uuid, p_target_id uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
  rd public.rounds;
  r public.rooms;
  me public.players;
  v_live boolean;
begin
  perform app_private.lock_round(p_round_id);
  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  -- No wallet row means nothing was ever bought or replaced: the defaults apply and there is nothing to wait for.
  if p_kind is not null then
    perform 1 from public.wallets where profile_id = uid for share;
  end if;
  select * into r from public.rooms where id = rd.room_id for update;
  if r.session_number is distinct from rd.session_number
     or r.current_round_number is distinct from rd.round_number then
    perform app_private.fail('invalid_phase');
  end if;
  -- While answering, only someone who has answered sees (and can react to) the others' answers.
  v_live := rd.state = 'ANSWERING' and r.phase = 'ANSWERING'
            and rd.game_type in ('unique_answer', 'closest', 'common', 'who_am_i')
            and exists (select 1 from public.submissions s where s.round_id = rd.id and s.player_id = me.id);
  if not v_live and (rd.state <> 'REVEAL' or rd.showing_scores or r.phase <> 'REVEAL') then
    perform app_private.fail('invalid_phase');
  end if;
  if p_target_id = me.id or p_kind not in ('pro','laugh','doubt','chicken','donkey','croc','cat','frog','rooster')
     or not exists (select 1 from public.submissions s
       where s.round_id = rd.id and s.player_id = p_target_id
         and (not v_live or s.player_id = any (rd.eligible_player_ids))) then
    perform app_private.fail('invalid_request');
  end if;
  if p_kind is null then
    delete from app_private.answer_reactions
      where round_id = rd.id and target_id = p_target_id and reactor_id = me.id;
  else
    if not app_private.owns_sticker(uid, p_kind) then perform app_private.fail('not_owned'); end if;
    if exists (select 1 from app_private.shop_rollout where enabled)
       and not exists (select 1 from jsonb_array_elements(app_private.sticker_equipment(uid)) q where q ->> 'kind' = p_kind)
       and not exists (select 1 from app_private.answer_reactions ar
         where ar.round_id = rd.id and ar.target_id = p_target_id and ar.reactor_id = me.id and ar.kind = p_kind) then
      perform app_private.fail('sticker_not_equipped');
    end if;
    insert into app_private.answer_reactions as ar(round_id,target_id,reactor_id,kind)
    values(rd.id,p_target_id,me.id,p_kind)
    on conflict (round_id,target_id,reactor_id) do update
      set kind = excluded.kind where ar.kind <> excluded.kind;
  end if;
  if found then perform app_private.bump_soft(rd.room_id); end if;
end;
$$;
revoke all on function public.set_answer_reaction(uuid,uuid,text) from public, anon;
grant execute on function public.set_answer_reaction(uuid,uuid,text) to authenticated;
