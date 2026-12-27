-- Premium reaction stickers in الكشك (collection شِلّة القهوة): a new catalog slot 'reaction', three items at 100 Fakka
-- (docs/economy/rules.md "Reaction"), and server-side ownership checks on set_answer_reaction.
--  * Buying works exactly like frames and titles (same wallet, ledger, ownership rows). Reactions are owned, never equipped:
--    an owner can use the sticker on any answer, so there is nothing to wear and wallet_equipped keeps its two slots.
--  * Everyone in the room sees a premium reaction. Only an owner can send one.
--  * Free reactions (pro, laugh, doubt) are untouched.

do $slot$
declare c record;
begin
  for c in select conname from pg_constraint
            where contype = 'c' and conrelid = 'public.catalog_items'::regclass and pg_get_constraintdef(oid) like '%slot%' loop
    execute format('alter table public.catalog_items drop constraint %I', c.conname);
  end loop;
end;
$slot$;
alter table public.catalog_items add constraint catalog_items_slot_check check (slot in ('frame', 'title', 'reaction'));

insert into public.catalog_items (sku, slot, name, tier, price, sort_order) values
  ('reaction-chicken', 'reaction', 'يا نهار أبيض', 'standard', 100, 16),
  ('reaction-donkey', 'reaction', 'أستاذ ورئيس قسم', 'standard', 100, 17),
  ('reaction-croc', 'reaction', 'مش قادر', 'standard', 100, 18);

-- Stored reaction kinds: the three free ones plus the premium stickers.
do $kind$
declare c record;
begin
  for c in select conname from pg_constraint
            where contype = 'c' and conrelid = 'app_private.answer_reactions'::regclass and pg_get_constraintdef(oid) like '%kind%' loop
    execute format('alter table app_private.answer_reactions drop constraint %I', c.conname);
  end loop;
end;
$kind$;
alter table app_private.answer_reactions
  add constraint answer_reactions_kind_check check (kind in ('pro', 'laugh', 'doubt', 'chicken', 'donkey', 'croc'));

-- set_answer_reaction: accept the premium kinds, but only from a player who owns the matching SKU.
-- Patched in place so whatever phase rules the live function already has stay as they are.
do $patch$
declare
  original text := pg_get_functiondef('public.set_answer_reaction(uuid,uuid,text)'::regprocedure);
  kinds text := $k$p_kind not in ('pro','laugh','doubt')$k$;
  anchor text := $a$  if p_kind is null then
    delete from app_private.answer_reactions$a$;
  owned text := $o$  if p_kind in ('chicken','donkey','croc')
     and not exists (select 1 from public.wallet_inventory wi where wi.profile_id = auth.uid() and wi.sku = 'reaction-' || p_kind) then
    perform app_private.fail('not_owned');
  end if;
  if p_kind is null then
    delete from app_private.answer_reactions$o$;
begin
  if cardinality(string_to_array(original, kinds)) <> 2 or cardinality(string_to_array(original, anchor)) <> 2 then
    raise exception 'Unexpected set_answer_reaction format';
  end if;
  execute replace(replace(original, kinds, $n$p_kind not in ('pro','laugh','doubt','chicken','donkey','croc')$n$), anchor, owned);
end;
$patch$;
