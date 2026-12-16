-- Fresh questions across matches.
-- Every time a round starts, each player in it is recorded as having seen that
-- question (keyed by their anonymous auth user, i.e. their phone/browser).
-- start_game then prefers questions that none of the players in the room have
-- seen, then the ones seen by the fewest of them, then the ones seen longest
-- ago, picking at random within each tier. Within one match questions never
-- repeat (they are drawn once, up front). When the pool runs out the oldest
-- seen questions come back first, so a match never fails for lack of fresh ones.

create table app_private.question_views (
  auth_user_id uuid not null,
  question_id  uuid not null references public.questions (id) on delete cascade,
  times_seen   int  not null default 1,
  last_seen_at timestamptz not null default now(),
  primary key (auth_user_id, question_id)
);
create index question_views_question_idx on app_private.question_views (question_id);

create or replace function app_private.record_question_views()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into app_private.question_views (auth_user_id, question_id, last_seen_at)
  select distinct p.auth_user_id, new.question_id, new.started_at
    from public.players p
   where p.room_id = new.room_id
     and (p.id = any (new.eligible_player_ids) or p.status = 'active')
  on conflict (auth_user_id, question_id) do update
    set times_seen = app_private.question_views.times_seen + 1,
        last_seen_at = excluded.last_seen_at;
  return new;
end;
$$;
revoke all on function app_private.record_question_views() from public, anon, authenticated;

create trigger rounds_record_question_views
  after insert on public.rounds
  for each row execute function app_private.record_question_views();

create or replace function public.start_game(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  game app_private.library_games;
  v_ids uuid[];
  v_diffs text[];
  v_users uuid[];
begin
  perform app_private.require_uid();
  if me.id is null then perform app_private.fail('not_a_member'); end if;
  select * into r from public.rooms where id = p_room_id for update;
  if r.host_player_id is distinct from me.id then perform app_private.fail('host_only'); end if;
  if r.phase not in ('LOBBY') then perform app_private.fail('invalid_phase'); end if;

  if r.settings ? 'library_id' then
    select * into game from app_private.library_games
     where id=(r.settings->>'library_id')::uuid and status='published' and game_type=r.game_type for update;
    if not found then perform app_private.fail('game_unavailable'); end if;
  end if;

  select coalesce(array_agg(x), '{}') into v_diffs from jsonb_array_elements_text(coalesce(r.settings -> 'difficulties', '[]')) x;
  select coalesce(array_agg(distinct p.auth_user_id), '{}') into v_users
    from public.players p where p.room_id = p_room_id and p.status = 'active';

  select coalesce(array_agg(id order by ord), '{}') into v_ids from (
    select q.id, row_number() over (
             order by coalesce(seen.viewers, 0),          -- seen by fewest players in the room
                      date_trunc('day', seen.last_seen) nulls first, -- then seen longest ago
                      random()) as ord                   -- random within a tier
      from public.questions q
      join public.private_answer_keys k on k.question_id = q.id
      left join public.question_packs pk on pk.id = q.pack_id
      left join lateral (
        select count(*) as viewers, max(v.last_seen_at) as last_seen
          from app_private.question_views v
         where v.question_id = q.id and v.auth_user_id = any (v_users)
      ) seen on true
     where q.game_type = r.game_type and q.status = 'published'
       and (game.id is null or q.pack_id is not distinct from game.pack_id)
       and (q.pack_id is null or pk.status = 'published')
       and (cardinality(v_diffs) = 0 or q.difficulty = any (v_diffs))
     order by ord
     limit (r.settings ->> 'rounds')::int
  ) picked;
  if cardinality(v_ids) = 0 then perform app_private.fail('no_questions'); end if;

  update public.rooms
     set settings = case when game.id is null then settings else settings ||
           jsonb_build_object('rounds',cardinality(v_ids),'library_name',game.name) end,
         question_ids = v_ids, session_number = session_number + 1, current_round_number = 0
   where id = p_room_id;
  update app_private.library_games set plays=plays+1 where id=game.id;
  perform app_private.start_round(p_room_id, 1);
end;
$$;
