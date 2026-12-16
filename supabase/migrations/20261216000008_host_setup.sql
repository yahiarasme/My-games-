-- Save the selected settings before the room code becomes visible. Existing clients
-- can continue to call host_library_game with its original signature.
create function public.host_configured_game(
  p_game_id uuid, p_display_name text, p_avatar text, p_rounds int,
  p_answer_seconds int, p_difficulties text[]
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  room public.rooms;
begin
  perform app_private.require_uid();
  if p_rounds is null or p_answer_seconds is null then perform app_private.fail('invalid_settings'); end if;
  result := public.host_library_game(p_game_id, p_display_name, p_avatar);
  select * into strict room from public.rooms where id=(result->>'room_id')::uuid;
  if p_rounds > (room.settings->>'library_count')::int then perform app_private.fail('invalid_settings'); end if;
  perform public.update_room_settings(room.id, room.game_type, p_rounds, p_answer_seconds, p_difficulties);
  return result;
end;
$$;

-- Retrieve the public thumbnail once instead of embedding image data in every snapshot.
create function public.library_cover(p_game_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_uid();
  return jsonb_build_object('cover', (
    select cover from app_private.library_cards where id=p_game_id and status='published' and is_enabled and questions>0
  ));
end;
$$;

revoke all on function public.host_configured_game(uuid,text,text,int,int,text[]), public.library_cover(uuid) from public, anon;
grant execute on function public.host_configured_game(uuid,text,text,int,int,text[]), public.library_cover(uuid) to authenticated;
