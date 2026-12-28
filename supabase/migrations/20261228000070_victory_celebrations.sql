-- Victory celebrations: a fifth independent equipment slot. They reuse the shop gate, the purchase receipts, ownership
-- checks, admin rights and the wallet ledger of 047; the three catalog rows below are all that is new for buying.
alter table public.catalog_items drop constraint catalog_items_slot_check,
  add constraint catalog_items_slot_check check (slot in ('frame','title','reaction','entrance','celebration'));
alter table public.wallet_equipped drop constraint wallet_equipped_slot_check,
  add constraint wallet_equipped_slot_check check (slot in ('frame','title','entrance','celebration'));
insert into public.catalog_items (sku,slot,name,tier,price,sort_order)
values ('celebration-no-players','celebration','مفيش لعيبة','standard',500,30),
       ('celebration-suiii','celebration','SUIIII','standard',500,31),
       ('celebration-king','celebration','الملك وصل','standard',500,32);

-- The wallet and equip answers carry the new slot. Same bodies, grants and owners as before.
do $patch$
declare
  fn regprocedure;
  original text;
  needle text := $n$'entrance', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'entrance')$n$;
  guard text := $n$p_slot not in ('frame', 'title', 'entrance')$n$;
begin
  foreach fn in array array['public.list_catalog()'::regprocedure, 'public.equip_item(text,text)'::regprocedure] loop
    original := pg_get_functiondef(fn);
    if cardinality(string_to_array(original, needle)) <> 2 then raise exception 'Unexpected equipment response in %',fn; end if;
    if fn = 'public.equip_item(text,text)'::regprocedure then
      if cardinality(string_to_array(original, guard)) <> 2 then raise exception 'Unexpected equipment slots'; end if;
      original := replace(original, guard, $n$p_slot not in ('frame', 'title', 'entrance', 'celebration')$n$);
    end if;
    execute replace(original, needle, needle || $n$,
      'celebration', (select e.sku from public.wallet_equipped e where e.profile_id = uid and e.slot = 'celebration')$n$);
  end loop;
end;
$patch$;

-- Who won, and with what, written once in the transaction that finishes the match. Nothing equipped afterwards can
-- change it. Private to the server: players only ever see the snapshot's short list below.
create table app_private.match_celebrations (
  room_id uuid not null references public.rooms(id) on delete cascade,
  session_number integer not null,
  player_id uuid not null references public.players(id) on delete cascade,
  sku text not null,
  position integer not null,
  finished_at timestamptz not null,
  primary key (room_id, session_number, player_id)
);
alter table app_private.match_celebrations enable row level security;
revoke all on app_private.match_celebrations from public, anon, authenticated;

-- The winners are the rank-one rows of the results that capture_match_results has just written: the same standings,
-- ties included, that the rewards use. A solo game and a game nobody scored in have no winner to celebrate. The name
-- sorts after capture_match_results, so its rows exist by the time this runs.
create function app_private.capture_match_celebrations()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.session_number <= 0 then return new; end if;
  insert into app_private.match_celebrations (room_id, session_number, player_id, sku, position, finished_at)
  select new.id, new.session_number, w.id, w.sku, (row_number() over (order by w.joined_at, w.id))::int, clock_timestamp()
  from (
    select p.id, p.joined_at, e.sku
    from public.player_match_results m
    join public.players p on p.room_id = m.room_id and p.auth_user_id = m.player_id and p.status = 'active'
    join public.wallet_equipped e on e.profile_id = p.auth_user_id and e.slot = 'celebration'
    where m.room_id = new.id and m.session_number = new.session_number
      and m.rank = 1 and m.player_count >= 2 and m.score > 0
  ) w
  on conflict (room_id, session_number, player_id) do nothing;
  return new;
end;
$$;
revoke all on function app_private.capture_match_celebrations() from public, anon, authenticated;
create trigger match_celebrations_capture after update of phase on public.rooms
for each row when (new.phase = 'FINISHED' and old.phase is distinct from new.phase)
execute function app_private.capture_match_celebrations();

-- Every member of the room sees the winners' choices for a short while after the match is settled: enough for a slow
-- phone to catch up, short enough that opening an old result later never replays anything.
do $patch$
declare
  original text := pg_get_functiondef('public.get_room_snapshot(text)'::regprocedure);
  needle text := $n$'players', v_players,$n$;
begin
  if cardinality(string_to_array(original, needle)) <> 2 then raise exception 'Unexpected room snapshot'; end if;
  execute replace(original, needle, needle || $n$
    'celebrations', case when r.phase = 'FINISHED' and exists (select from app_private.shop_rollout where enabled) then
      (select coalesce(jsonb_agg(jsonb_build_object(
          'id', c.room_id || ':' || c.session_number || ':' || c.player_id,
          'player_id', c.player_id, 'sku', c.sku, 'at', c.finished_at) order by c.position), '[]'::jsonb)
         from app_private.match_celebrations c
         join public.players p on p.id = c.player_id and p.status = 'active'
        where c.room_id = r.id and c.session_number = r.session_number
          and c.finished_at > clock_timestamp() - interval '30 seconds') end,$n$);
end;
$patch$;
