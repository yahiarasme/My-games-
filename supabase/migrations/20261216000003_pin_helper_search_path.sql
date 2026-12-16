-- Supabase security advisor (0011): pin search_path on the small non-definer helpers too.
alter function app_private.fail(text) set search_path = '';
alter function app_private.lock_round(uuid) set search_path = '';
alter function app_private.validate_identity(text, text) set search_path = '';
alter function app_private.parse_number(text) set search_path = '';
alter function app_private.public_question(public.questions) set search_path = '';
