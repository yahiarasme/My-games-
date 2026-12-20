-- Test bots: a tester host (admin or listed tester) can add fake players to a lobby and have them
-- answer, so a game can be tried alone. Bots are ordinary players rows with a random auth user id.
-- They never refresh last_seen_at, so host failover never picks one.

alter table public.players add column is_bot boolean not null default false;

create or replace function public.can_use_test_bots()
returns boolean language sql stable security definer set search_path = '' as $$
  select app_private.is_tester();
$$;

create or replace function public.add_test_bots(p_room_id uuid, p_count int)
returns int language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  v_names text[] := array['بوت أحمد','بوت منى','بوت كريم','بوت سلمى','بوت عمر','بوت نور','بوت ياسر','بوت هدى','بوت مازن','بوت دعاء'];
  v_avatars text[] := array['cream','falafel','tea','eggplant','bean','jug','tuktuk','koshari','bread','fish','mango','microbus','donkey','camel','cat','bird','slipper','gas','fan','pyramid'];
  v_active int;
  v_bots int;
  v_added int := 0;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  if not app_private.is_tester() then perform app_private.fail('admin_only'); end if;
  if p_count is null or p_count not between 1 and 10 then perform app_private.fail('invalid_request'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase <> 'LOBBY' then perform app_private.fail('invalid_phase'); end if;
  select count(*), count(*) filter (where is_bot) into v_active, v_bots
    from public.players where room_id = r.id and status = 'active';
  if v_active + p_count > 20 then perform app_private.fail('room_full'); end if;
  for i in 1..p_count loop
    insert into public.players (room_id, auth_user_id, display_name, avatar, role, is_bot, last_seen_at)
    values (r.id, gen_random_uuid(),
            v_names[1 + (v_bots + i - 1) % 10] || case when v_bots + i > 10 then ' ' || (v_bots + i) else '' end,
            v_avatars[1 + floor(random() * 20)::int], 'player', true, now() - interval '1 hour');
    v_added := v_added + 1;
  end loop;
  perform app_private.bump(r.id);
  return v_added;
end;
$$;

-- The host's client calls this on each state change; every bot that still owes an action does it.
create or replace function public.bots_play(p_room_id uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  rd public.rounds;
  b public.players;
  v_old_sub text := current_setting('request.jwt.claim.sub', true);
  v_old_claims text := current_setting('request.jwt.claims', true);
  v_answer text;
  v_opts jsonb;
  v_target numeric;
  v_acts int := 0;
  v_stage text;
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  if not app_private.is_tester() then perform app_private.fail('admin_only'); end if;
  select * into r from public.rooms where id = p_room_id;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;

  if r.phase = 'ANSWERING' then
    select * into rd from public.rounds
     where room_id = r.id and session_number = r.session_number and round_number = r.current_round_number;
    if rd.id is null or rd.state <> 'ANSWERING' then return 0; end if;
  elsif r.phase = 'WAGER' then
    v_stage := r.wager ->> 'stage';
  else
    return 0;
  end if;

  for b in select * from public.players where room_id = r.id and is_bot and status = 'active' order by joined_at loop
    perform set_config('request.jwt.claim.sub', b.auth_user_id::text, true);
    perform set_config('request.jwt.claims',
      jsonb_build_object('sub', b.auth_user_id, 'role', 'authenticated', 'is_anonymous', true)::text, true);
    begin
      if r.phase = 'ANSWERING' then
        if b.id = any (rd.eligible_player_ids)
           and not exists (select 1 from public.submissions s where s.round_id = rd.id and s.player_id = b.id) then
          if rd.game_type = 'majority' then
            v_opts := coalesce(rd.question_snapshot -> 'options', '[]');
            v_answer := v_opts ->> floor(random() * greatest(jsonb_array_length(v_opts), 1))::int;
          elsif rd.game_type = 'closest' then
            v_target := (rd.answer_snapshot ->> 'numeric_target')::numeric;
            v_answer := round(v_target + (random() - 0.5) * greatest(abs(v_target) * 0.6, 10))::text;
          else
            select case when random() < 0.65 and jsonb_array_length(a) > 0
                        then case jsonb_typeof(a -> 0) when 'string' then a ->> 0 else a -> 0 ->> 'answer' end
                        else 'إجابة ' || floor(random() * 90 + 10)::int end
              into v_answer from (select coalesce(rd.answer_snapshot -> 'accepted_answers', '[]') a) x;
            -- Spread bots over several accepted answers so repeats happen sometimes.
            if v_answer is not null and random() < 0.5 and jsonb_array_length(rd.answer_snapshot -> 'accepted_answers') > 1 then
              select case jsonb_typeof(e) when 'string' then e #>> '{}' else e ->> 'answer' end into v_answer
                from jsonb_array_elements(rd.answer_snapshot -> 'accepted_answers') e order by random() limit 1;
            end if;
          end if;
          perform public.submit_answer(rd.id, v_answer, gen_random_uuid(), null);
          v_acts := v_acts + 1;
        end if;
      elsif v_stage = 'vote' then
        if not exists (select 1 from public.final_wagers w where w.room_id = r.id and w.session_number = r.session_number
                          and w.player_id = b.id and w.difficulty_vote is not null)
           and (r.wager -> 'eligible') ? b.id::text then
          select d into v_answer from jsonb_array_elements_text(r.wager -> 'available') d order by random() limit 1;
          perform public.vote_final_difficulty(r.id, v_answer);
          v_acts := v_acts + 1;
        end if;
      elsif v_stage = 'stake' then
        if not exists (select 1 from public.final_wagers w where w.room_id = r.id and w.session_number = r.session_number
                          and w.player_id = b.id and w.stake is not null)
           and (r.wager -> 'eligible') ? b.id::text then
          perform public.set_final_stake(r.id, case when random() < 0.5 then 20 else 0 end);
          v_acts := v_acts + 1;
        end if;
      end if;
    exception when others then
      null; -- a closed round or an advanced phase just means this bot is too late
    end;
  end loop;

  perform set_config('request.jwt.claim.sub', coalesce(v_old_sub, ''), true);
  perform set_config('request.jwt.claims', coalesce(v_old_claims, ''), true);
  return v_acts;
end;
$$;

revoke all on function public.can_use_test_bots(), public.add_test_bots(uuid, int), public.bots_play(uuid) from public, anon;
grant execute on function public.can_use_test_bots(), public.add_test_bots(uuid, int), public.bots_play(uuid) to authenticated;
