-- Reactions while waiting (owner request 2026-12-19): once you have answered, you can react
-- to the answers already shown on the waiting screen, not only after the reveal.
-- Same visibility rule as the live answers: unique_answer and closest, ANSWERING, and only a
-- player with a stored submission for this round. Reactions stay on the submission, so they
-- carry over to the reveal unchanged. Live answers now carry the reaction summary.

create or replace function public.set_answer_reaction(p_round_id uuid, p_target_id uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  rd public.rounds;
  r public.rooms;
  me public.players;
  v_live boolean;
begin
  perform app_private.require_uid();
  perform app_private.lock_round(p_round_id);
  select * into rd from public.rounds where id = p_round_id;
  if rd.id is null then perform app_private.fail('round_not_found'); end if;
  me := app_private.current_player(rd.room_id);
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = rd.room_id for update;
  if r.session_number is distinct from rd.session_number
     or r.current_round_number is distinct from rd.round_number then
    perform app_private.fail('invalid_phase');
  end if;
  -- While answering, only someone who has answered sees (and can react to) the others' answers.
  v_live := rd.state = 'ANSWERING' and r.phase = 'ANSWERING'
            and rd.game_type in ('unique_answer', 'closest')
            and exists (select 1 from public.submissions s where s.round_id = rd.id and s.player_id = me.id);
  if not v_live and (rd.state <> 'REVEAL' or rd.showing_scores or r.phase <> 'REVEAL') then
    perform app_private.fail('invalid_phase');
  end if;
  if p_target_id = me.id or p_kind not in ('pro','laugh','doubt')
     or not exists (select 1 from public.submissions s
       where s.round_id = rd.id and s.player_id = p_target_id
         and (not v_live or s.player_id = any (rd.eligible_player_ids))) then
    perform app_private.fail('invalid_request');
  end if;
  if p_kind is null then
    delete from app_private.answer_reactions
      where round_id = rd.id and target_id = p_target_id and reactor_id = me.id;
  else
    insert into app_private.answer_reactions as ar(round_id,target_id,reactor_id,kind)
    values(rd.id,p_target_id,me.id,p_kind)
    on conflict (round_id,target_id,reactor_id) do update
      set kind = excluded.kind where ar.kind <> excluded.kind;
  end if;
  if found then perform app_private.bump(rd.room_id); end if;
end;
$$;
revoke all on function public.set_answer_reaction(uuid,uuid,text) from public, anon;
grant execute on function public.set_answer_reaction(uuid,uuid,text) to authenticated;

-- Add the reaction summary to live answers without changing other snapshot fields.
do $migration$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  field text := $field$jsonb_build_object('player_id', s.player_id, 'answer', s.raw_answer)$field$;
begin
  if strpos(original, field) = 0 then raise exception 'Unexpected room snapshot format'; end if;
  execute replace(original, field,
    $new$jsonb_build_object('player_id', s.player_id, 'answer', s.raw_answer,
                                  'reactions', app_private.reaction_summary(rd.id, s.player_id, me.id))$new$);
end;
$migration$;
