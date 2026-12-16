-- A library game pairs a rules engine with one question source.
-- The original game uses unpacked questions. Existing rooms retain their old scope.
create table app_private.library_games (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 1 and 60),
  author text not null check (length(author) between 1 and 50),
  description text not null check (length(description) between 1 and 400),
  cover text check (length(cover) <= 70000 and cover ~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$'),
  game_type text not null references public.game_types(id),
  pack_id uuid references public.question_packs(id) on delete restrict,
  status text not null check (status in ('published','draft','archived')),
  plays bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table app_private.library_games enable row level security;
revoke all on app_private.library_games from public, anon, authenticated;
insert into app_private.library_games(name, author, description, game_type, status, plays)
select 'الأقرب صح', 'لَمّة', 'خمّن الإجابة بالأرقام. اختار نقاطك حسب ثقتك في الإجابة، ولو كنت الأقرب تكسبها!',
       'closest', 'published', coalesce(sum(session_number),0) from public.rooms;

create view app_private.library_cards as
select g.*, t.is_enabled, p.name as pack_name, p.status as pack_status,
  (select count(*) from public.questions q join public.private_answer_keys k on k.question_id=q.id
   where q.game_type=g.game_type and q.status='published'
     and q.pack_id is not distinct from g.pack_id
     and (g.pack_id is null or p.status='published')) as questions
from app_private.library_games g join public.game_types t on t.id=g.game_type
left join public.question_packs p on p.id=g.pack_id;
revoke all on app_private.library_cards from public, anon, authenticated;

create function public.list_library(p_search text default '', p_offset int default 0, p_admin boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_uid();
  if p_admin then perform app_private.require_admin(); end if;
  return (with matches as (
    select c.id, c.updated_at from app_private.library_cards c
    where (p_admin or (c.status='published' and c.is_enabled and c.questions>0))
      and strpos(translate(lower(c.name || ' ' || c.author || ' ' || c.description),'أإآـًٌٍَُِّْ','ااا'),
                 translate(lower(trim(coalesce(p_search,''))),'أإآـًٌٍَُِّْ','ااا'))>0
  ), page as (
    select id from matches order by updated_at desc, id limit 12 offset greatest(p_offset,0)
  )
  select jsonb_build_object('total',(select count(*) from matches), 'rows',
    coalesce(jsonb_agg(case when p_admin then to_jsonb(c)
      else to_jsonb(c) - array['pack_id','pack_name','pack_status','status','is_enabled'] end
      order by c.updated_at desc,c.id),'[]'::jsonb))
  from page join app_private.library_cards c using(id));
end;
$$;

create function public.admin_save_game(p_game jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_pack uuid;
  v_name text := trim(p_game->>'name');
  v_type text := p_game->>'game_type';
begin
  perform app_private.require_admin();
  v_id := (p_game->>'id')::uuid;
  if v_id is not null then
    perform 1 from app_private.library_games where id=v_id for update;
    if not found then perform app_private.fail('not_found'); end if;
  end if;
  if p_game->>'pack_id'='new' then
    v_pack := public.admin_save_pack(jsonb_build_object('name',v_name,'status','published'));
  else
    v_pack := (p_game->>'pack_id')::uuid;
  end if;
  insert into app_private.library_games(id,name,author,description,cover,game_type,pack_id,status)
  values(coalesce(v_id,gen_random_uuid()),v_name,trim(p_game->>'author'),trim(p_game->>'description'),
         p_game->>'cover',v_type,v_pack,p_game->>'status')
  on conflict(id) do update set name=excluded.name,author=excluded.author,description=excluded.description,
    cover=excluded.cover,game_type=excluded.game_type,pack_id=excluded.pack_id,status=excluded.status,updated_at=now()
  returning id into v_id;
  perform app_private.audit('game.save', v_id::text, jsonb_build_object('name',v_name,'status',p_game->>'status'));
  return v_id;
exception
  when unique_violation then perform app_private.fail('already_exists');
  when check_violation or not_null_violation or foreign_key_violation then perform app_private.fail('invalid_request');
end;
$$;

create function public.host_library_game(p_game_id uuid, p_display_name text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  game app_private.library_cards;
  result jsonb;
begin
  perform app_private.require_uid();
  select * into game from app_private.library_cards where id=p_game_id and status='published' and is_enabled and questions>0;
  if not found then perform app_private.fail('game_unavailable'); end if;
  result := public.create_room(p_display_name,p_avatar);
  update public.rooms set game_type=game.game_type,
    settings=settings || jsonb_build_object('library_id',game.id,'library_name',game.name,'library_count',game.questions,
       'rounds',least(5,game.questions))
    where id=(result->>'room_id')::uuid;
  perform app_private.bump((result->>'room_id')::uuid);
  return result;
end;
$$;

revoke all on function public.list_library(text,int,boolean), public.admin_save_game(jsonb),
  public.host_library_game(uuid,text,text) from public, anon;
grant execute on function public.list_library(text,int,boolean), public.admin_save_game(jsonb),
  public.host_library_game(uuid,text,text) to authenticated;

create or replace function public.start_game(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.players := app_private.current_player(p_room_id);
  r public.rooms;
  game app_private.library_games;
  v_ids uuid[];
  v_diffs text[];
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

  select coalesce(array_agg(id), '{}') into v_ids from (
    select q.id from public.questions q
      join public.private_answer_keys k on k.question_id = q.id
      left join public.question_packs pk on pk.id = q.pack_id
     where q.game_type = r.game_type and q.status = 'published'
       and (game.id is null or q.pack_id is not distinct from game.pack_id)
       and (q.pack_id is null or pk.status = 'published')
       and (cardinality(v_diffs) = 0 or q.difficulty = any (v_diffs))
     order by random()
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
