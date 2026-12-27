-- Premium reaction stickers, second half of شِلّة القهوة: cat (قفشتك), frog (إنت بتقول إيه؟), rooster (اتعلم يا ابني).
-- Same slot, price and ownership rules as migration 060 (100 Fakka, owned not worn, only an owner can send one).

insert into public.catalog_items (sku, slot, name, tier, price, sort_order) values
  ('reaction-cat', 'reaction', 'قفشتك', 'standard', 100, 19),
  ('reaction-frog', 'reaction', 'إنت بتقول إيه؟', 'standard', 100, 20),
  ('reaction-rooster', 'reaction', 'اتعلم يا ابني', 'standard', 100, 21);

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
  add constraint answer_reactions_kind_check
  check (kind in ('pro', 'laugh', 'doubt', 'chicken', 'donkey', 'croc', 'cat', 'frog', 'rooster'));

-- set_answer_reaction: widen both lists, keeping the live function otherwise as it is.
do $patch$
declare
  original text := pg_get_functiondef('public.set_answer_reaction(uuid,uuid,text)'::regprocedure);
  kinds_old text := $k$p_kind not in ('pro','laugh','doubt','chicken','donkey','croc')$k$;
  kinds_new text := $k$p_kind not in ('pro','laugh','doubt','chicken','donkey','croc','cat','frog','rooster')$k$;
  owned_old text := $o$p_kind in ('chicken','donkey','croc')$o$;
  owned_new text := $o$p_kind in ('chicken','donkey','croc','cat','frog','rooster')$o$;
begin
  if cardinality(string_to_array(original, kinds_old)) <> 2 or cardinality(string_to_array(original, owned_old)) <> 2 then
    raise exception 'Unexpected set_answer_reaction format';
  end if;
  execute replace(replace(original, kinds_old, kinds_new), owned_old, owned_new);
end;
$patch$;
