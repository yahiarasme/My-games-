-- The lobby card must equal the library row (engine.test.sql "lobby and host get exactly the same
-- public card"). Migration 39 added has_extra_packs to the library card but library_cover still
-- omitted it, so the two diverged.
create or replace function public.library_cover(p_game_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_uid();
  return coalesce((
    select jsonb_build_object(
      'id', c.id, 'name', c.name, 'author', c.author, 'description', c.description,
      'cover', c.cover, 'game_type', c.game_type, 'questions', c.questions,
      'plays', c.plays, 'updated_at', c.updated_at, 'is_testing', c.is_testing,
      'has_extra_packs', c.has_extra_packs
    )
    from app_private.library_cards c
    where c.id=p_game_id and c.status='published' and c.is_enabled and c.questions>0
  ), '{"cover":null}'::jsonb);
end;
$$;
