-- Extra packs share a card without moving questions or changing their history.
create table app_private.library_extra_packs (
  game_id uuid references app_private.library_games on delete cascade,
  pack_id uuid references public.question_packs on delete cascade,
  retired_card uuid unique references app_private.library_games on delete set null,
  primary key (game_id,pack_id),
  check (game_id <> retired_card)
);
alter table app_private.library_extra_packs enable row level security;
revoke all on app_private.library_extra_packs from public, anon, authenticated;

insert into public.question_packs(name,status) values ('أنا مين؟ · عبر التاريخ','published')
on conflict(name) do nothing;

do $link$
declare
  main_id uuid;
  extra uuid;
  old_card uuid;
begin
  select id into strict main_id from app_private.library_games
    where name='أنا مين؟' and game_type='who_am_i';
  select id into strict extra from public.question_packs where name='أنا مين؟ · عبر التاريخ';
  select id into old_card from app_private.library_games where game_type='who_am_i'
    and name='أنا مين؟ · عبر التاريخ' and pack_id=extra;
  insert into app_private.library_extra_packs values(main_id,extra,old_card);
  update app_private.library_games set status='archived',updated_at=now() where id=old_card;
  update app_private.library_games set updated_at=now(),
    description='من الصحابة والأنبياء لعلماء وقادة من التاريخ. اعرف الشخصية من أقل عدد تلميحات، وفي الآخر سؤال حسم بـ٥ نقاط.'
    where id=main_id;
end;
$link$;

create function app_private.in_library_pack(card_id uuid, base_pack uuid, candidate uuid)
returns boolean language sql stable set search_path='' as $$
  select candidate is not distinct from base_pack or exists (
    select from app_private.library_extra_packs where game_id=card_id and pack_id=candidate
  );
$$;
revoke all on function app_private.in_library_pack(uuid,uuid,uuid) from public, anon, authenticated;

create or replace view app_private.library_cards as
select g.id,g.name,g.author,g.description,g.cover,g.game_type,g.pack_id,g.status,g.plays,g.updated_at,
  (t.is_enabled or (t.is_testing and app_private.is_tester())) as is_enabled,
  case when extra.names is null then p.name else concat_ws(' + ',p.name,extra.names) end as pack_name,
  case when extra.live then 'published' else p.status end as pack_status,
  (select count(*) from public.questions q join public.private_answer_keys k on k.question_id=q.id
     left join public.question_packs pk on pk.id=q.pack_id
   where q.game_type=g.game_type and q.status='published'
     and app_private.in_library_pack(g.id,g.pack_id,q.pack_id)
     and (q.pack_id is null or pk.status='published')) as questions,
  (t.is_testing and not t.is_enabled) as is_testing,
  (extra.names is not null) as has_extra_packs
from app_private.library_games g join public.game_types t on t.id=g.game_type
left join public.question_packs p on p.id=g.pack_id
left join lateral (
  select string_agg(ep.name,' + ' order by ep.name) names,bool_or(ep.status='published') live
  from app_private.library_extra_packs e join public.question_packs ep on ep.id=e.pack_id
  where e.game_id=g.id
) extra on true
where (t.id <> 'who_am_i' or app_private.is_admin())
  and not exists(select from app_private.library_extra_packs e where e.retired_card=g.id);
revoke all on app_private.library_cards from public, anon, authenticated;

-- Keep existing RPCs, locking and admin guards. Abort on a different engine version.
do $patch$
declare
  s text := pg_get_functiondef('public.start_game(uuid)'::regprocedure);
  w text := pg_get_functiondef('app_private.start_wager(uuid)'::regprocedure);
  pool text := 'q.pack_id is not distinct from game.pack_id';
  cap text := 'x.pack_id is not distinct from game.pack_id';
  final_pool text := 'g.pack_id is not distinct from q.pack_id';
begin
  if cardinality(string_to_array(s,pool))<>3 or strpos(s,cap)=0 or strpos(w,final_pool)=0 then
    raise exception 'Unknown library filters';
  end if;
  execute replace(replace(s,pool,'app_private.in_library_pack(game.id,game.pack_id,q.pack_id)'),
    cap,$cap$app_private.in_library_pack(game.id,game.pack_id,x.pack_id))
      and (x.pack_id is null or exists(select from public.question_packs xp where xp.id=x.pack_id and xp.status='published')$cap$);
  execute replace(w,final_pool,'app_private.in_library_pack(g.id,g.pack_id,q.pack_id)');
end;
$patch$;
