-- Keep the existing cover field for older clients. Fetch one public card by
-- stable ID, without attaching the thumbnail to every room snapshot.
create or replace function public.library_cover(p_game_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_uid();
  return coalesce((
    select jsonb_build_object(
      'id', c.id, 'name', c.name, 'author', c.author, 'description', c.description,
      'cover', c.cover, 'game_type', c.game_type, 'questions', c.questions,
      'plays', c.plays, 'updated_at', c.updated_at
    )
    from app_private.library_cards c
    where c.id=p_game_id and c.status='published' and c.is_enabled and c.questions>0
  ), '{"cover":null}'::jsonb);
end;
$$;
