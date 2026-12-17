-- Stable player identity: UUID is auth.uid(), unchanged by in-place OAuth linking.
-- Membership IDs remain room-local to preserve existing gameplay and reconnect.
create table public.player_profiles (
  id uuid primary key,
  display_name text not null check (char_length(display_name) between 1 and 24),
  avatar text not null check (char_length(avatar) between 1 and 16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.player_match_results (
  player_id uuid not null references public.player_profiles(id),
  room_id uuid not null,
  session_number integer not null check (session_number > 0),
  game_type text not null references public.game_types(id),
  library_game_id uuid,
  score bigint not null,
  rank bigint not null check (rank > 0),
  player_count bigint not null check (player_count >= rank),
  completed_at timestamptz not null default now(),
  primary key (room_id, session_number, player_id)
);
create index player_match_results_player_idx on public.player_match_results(player_id, completed_at desc);

alter table public.player_profiles enable row level security;
alter table public.player_match_results enable row level security;
revoke all on public.player_profiles, public.player_match_results from public, anon, authenticated;
-- RPCs are the only write path. Own result reads are available for a future stats UI.
grant select on public.player_profiles, public.player_match_results to authenticated;
create policy profile_owner_read on public.player_profiles for select to authenticated
  using (id = (select auth.uid()));
create policy result_owner_read on public.player_match_results for select to authenticated
  using (player_id = (select auth.uid()));

-- Preserve legacy identity; old emoji avatars remain renderable. New profile edits
-- accept only the Egyptian avatar catalog. No inference of historical match results.
insert into public.player_profiles(id, display_name, avatar)
select distinct on (auth_user_id) auth_user_id, display_name, avatar
from public.players
order by auth_user_id, joined_at desc, id desc
on conflict (id) do nothing;

create function public.get_player_profile()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := app_private.require_uid();
begin
  return (select jsonb_build_object('id', p.id, 'display_name', p.display_name, 'avatar', p.avatar)
          from public.player_profiles p where p.id = uid);
end;
$$;

create function public.save_player_profile(p_display_name text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := app_private.require_uid();
  name text := app_private.validate_identity(p_display_name, p_avatar);
begin
  if p_avatar not in ('cream','falafel','tea','eggplant','bean','jug','tuktuk','koshari','bread','fish','mango',
    'microbus','donkey','camel','cat','bird','slipper','gas','fan','pyramid') then
    perform app_private.fail('invalid_avatar');
  end if;
  insert into public.player_profiles(id, display_name, avatar) values(uid, name, p_avatar)
    on conflict(id) do update set display_name=excluded.display_name, avatar=excluded.avatar, updated_at=now();
  return public.get_player_profile();
end;
$$;

-- Keep old clients working: their first membership can seed a profile; subsequent
-- memberships always use the persisted profile, even via the legacy RPC signatures.
create function app_private.membership_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.player_profiles;
begin
  insert into public.player_profiles(id, display_name, avatar)
    values(new.auth_user_id, new.display_name, new.avatar)
    on conflict(id) do nothing;
  select * into strict p from public.player_profiles where id = new.auth_user_id;
  new.display_name := p.display_name;
  new.avatar := p.avatar;
  return new;
end;
$$;
create trigger membership_identity before insert on public.players
for each row execute function app_private.membership_identity();

create function public.host_profile_game(p_game_id uuid, p_rounds int, p_answer_seconds int, p_difficulties text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.player_profiles;
begin
  select * into p from public.player_profiles where id=app_private.require_uid();
  if not found then perform app_private.fail('profile_required'); end if;
  return public.host_configured_game(p_game_id, p.display_name, p.avatar, p_rounds, p_answer_seconds, p_difficulties);
end;
$$;

create function public.join_profile_room(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.player_profiles;
begin
  select * into p from public.player_profiles where id=app_private.require_uid();
  if not found then perform app_private.fail('profile_required'); end if;
  return public.join_room(p_code,p.display_name,p.avatar);
end;
$$;

-- All engine paths to FINISHED (including final-wager fallback) pass through this
-- trigger in the same transaction as the authoritative final state.
-- Deliberately no room FK: room cleanup must not erase completed match history.
create function app_private.capture_match_results()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.session_number <= 0 then return new; end if;
  with totals as (
    select p.auth_user_id as player_id, coalesce(sum(sc.points),0)::bigint as score
    from public.players p
    left join (public.round_scores sc join public.rounds r
      on r.id=sc.round_id and r.room_id=new.id and r.session_number=new.session_number)
      on sc.player_id=p.id
    where p.room_id=new.id and p.status='active'
    group by p.auth_user_id
  ), standings as (
    select *, rank() over(order by score desc) as rank, count(*) over() as player_count from totals
  )
  insert into public.player_match_results(player_id,room_id,session_number,game_type,library_game_id,score,rank,player_count)
  select player_id,new.id,new.session_number,new.game_type,(new.settings->>'library_id')::uuid,score,rank,player_count
  from standings
  on conflict (room_id,session_number,player_id) do nothing;
  return new;
end;
$$;
create trigger capture_match_results after update of phase on public.rooms
for each row when (new.phase='FINISHED' and old.phase is distinct from new.phase)
execute function app_private.capture_match_results();

revoke all on function app_private.membership_identity(), app_private.capture_match_results() from public, anon, authenticated;
revoke all on function public.get_player_profile(), public.save_player_profile(text,text),
  public.host_profile_game(uuid,int,int,text[]), public.join_profile_room(text) from public, anon;
grant execute on function public.get_player_profile(), public.save_player_profile(text,text),
  public.host_profile_game(uuid,int,int,text[]), public.join_profile_room(text) to authenticated;
