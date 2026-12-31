-- Errors that players hit in the app, so the admin sees them without a player complaining.
-- One row per kind of error (the app sends a short fingerprint), counting how often and how many players. No player ids
-- leave the database: the admin sees counts only. Rows older than 30 days are deleted by a daily job.
create table app_private.client_errors (
  fingerprint text primary key check (char_length(fingerprint) between 4 and 64),
  source      text not null check (source in ('window', 'promise', 'react', 'api')),
  message     text not null,
  stack       text,
  route       text,
  build       text,
  user_agent  text,
  first_at    timestamptz not null default now(),
  last_at     timestamptz not null default now(),
  hits        integer not null default 1,
  reporters   uuid[] not null default '{}',
  resolved_at timestamptz
);
alter table app_private.client_errors enable row level security;
create index client_errors_last_idx on app_private.client_errors (last_at desc);

-- Flood guard: at most 120 reports a minute for the whole app, however many tabs are broken at once.
create table app_private.client_error_budget (minute timestamptz primary key, n integer not null default 0);

alter table app_private.client_error_budget enable row level security;

create function public.log_client_error(
  p_fingerprint text, p_source text, p_message text, p_stack text default null,
  p_route text default null, p_build text default null, p_user_agent text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_min timestamptz := date_trunc('minute', now());
  v_n integer;
begin
  if p_fingerprint is null or char_length(p_fingerprint) not between 4 and 64
     or p_source is null or p_source not in ('window', 'promise', 'react', 'api')
     or p_message is null then
    return; -- a bad report is dropped; reporting must never raise an error of its own
  end if;

  insert into app_private.client_error_budget as b (minute, n) values (v_min, 1)
    on conflict (minute) do update set n = b.n + 1 returning b.n into v_n;
  if v_n > 120 then return; end if;

  update app_private.client_errors e
     set last_at = now(), hits = e.hits + 1, resolved_at = null, build = coalesce(left(p_build, 40), e.build),
         reporters = case when v_uid is null or v_uid = any (e.reporters) or cardinality(e.reporters) >= 200
                          then e.reporters else e.reporters || v_uid end
   where e.fingerprint = p_fingerprint;
  if found then return; end if;

  -- A new kind of error. Never keep more than 300 kinds: a runaway bug must not fill the database.
  if (select count(*) from app_private.client_errors) >= 300 then return; end if;
  insert into app_private.client_errors (fingerprint, source, message, stack, route, build, user_agent, reporters)
  values (p_fingerprint, p_source, left(p_message, 300), left(p_stack, 2000), left(p_route, 100), left(p_build, 40),
          left(p_user_agent, 200), case when v_uid is null then '{}' else array[v_uid] end)
  on conflict (fingerprint) do nothing;
end;
$$;
revoke all on function public.log_client_error(text, text, text, text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text, text, text, text) to anon, authenticated;

create function public.admin_client_errors(p_days integer default 7)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  d integer := least(greatest(coalesce(p_days, 7), 1), 30);
begin
  perform app_private.require_admin();
  return jsonb_build_object(
    'days', d,
    'errors', coalesce((select jsonb_agg(jsonb_build_object(
        'fingerprint', e.fingerprint, 'source', e.source, 'message', e.message, 'stack', e.stack, 'route', e.route,
        'build', e.build, 'user_agent', e.user_agent, 'first_at', e.first_at, 'last_at', e.last_at,
        'hits', e.hits, 'players', cardinality(e.reporters), 'resolved', e.resolved_at is not null)
        order by (e.resolved_at is null) desc, e.last_at desc)
      from (select * from app_private.client_errors where last_at >= now() - make_interval(days => d)
            order by last_at desc limit 200) e), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_client_errors(integer) from public, anon;
grant execute on function public.admin_client_errors(integer) to authenticated;

create function public.admin_resolve_client_error(p_fingerprint text, p_resolved boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  update app_private.client_errors set resolved_at = case when p_resolved then now() end where fingerprint = p_fingerprint;
end;
$$;
revoke all on function public.admin_resolve_client_error(text, boolean) from public, anon;
grant execute on function public.admin_resolve_client_error(text, boolean) to authenticated;

create function app_private.purge_client_errors() returns void language sql security definer set search_path = '' as $$
  delete from app_private.client_errors where last_at < now() - interval '30 days';
  delete from app_private.client_error_budget where minute < now() - interval '1 hour';
$$;
revoke all on function app_private.purge_client_errors() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'lamma-client-errors-purge';
    perform cron.schedule('lamma-client-errors-purge', '23 3 * * *', 'select app_private.purge_client_errors()');
  else
    raise notice 'pg_cron not available: client error purge is not scheduled';
  end if;
end $$;
