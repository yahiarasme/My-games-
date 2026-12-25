-- Retire only the private trial gates. Keep the normal membership, host,
-- round eligibility, moderation, bot and question-management checks.
drop trigger guard_who_room on public.rooms;
drop function app_private.guard_who_room();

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
where not exists(select from app_private.library_extra_packs e where e.retired_card=g.id);
revoke all on app_private.library_cards from public, anon, authenticated;

do $launch$
declare
  f regprocedure;
  original text;
  gate text := $g$ or (r.game_type='who_am_i' and not app_private.is_admin())$g$;
  start_gate text := $g$if r.game_type='who_am_i' then perform app_private.require_admin(); end if;$g$;
  stats_gate text := $g$(m.game_type <> 'who_am_i' or app_private.is_admin())$g$;
begin
  foreach f in array array['public.join_room(text,text,text)'::regprocedure,
                           'public.get_room_snapshot(text)'::regprocedure] loop
    original := pg_get_functiondef(f);
    if strpos(original,gate)=0 then raise exception 'Unexpected trial gate in %',f; end if;
    execute replace(original,gate,'');
  end loop;
  original := pg_get_functiondef('public.start_game(uuid)'::regprocedure);
  if strpos(original,start_gate)=0 then raise exception 'Unexpected start gate'; end if;
  execute replace(original,start_gate,'');

  -- Only games completed after launch enter the public profile aggregates.
  original := pg_get_functiondef('app_private.profile_stats(uuid)'::regprocedure);
  if cardinality(string_to_array(original,stats_gate))<>4 then raise exception 'Unexpected stats filters'; end if;
  execute replace(original,stats_gate,format(
    $g$(m.game_type <> 'who_am_i' or m.completed_at >= %L::timestamptz or app_private.is_admin())$g$,now()));
  update public.game_types set is_enabled=true,is_testing=false where id='who_am_i';
  if not found then raise exception 'Missing game'; end if;
end;
$launch$;
