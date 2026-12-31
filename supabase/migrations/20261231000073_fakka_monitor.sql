-- Fakka monitor: every 5 minutes check that wallets match the ledger and that match rewards are being delivered.
-- Problems are written to app_private.fakka_alerts (one open row per kind, closed when the problem clears) and shown
-- to admins through admin_fakka_health(). Read-only: the check never touches a wallet or a ledger row.
-- An optional webhook (Slack, Discord, ntfy-style JSON) is called for each newly opened alert, but only when
-- the pg_net extension exists and app_private.fakka_monitor.webhook_url is set. Both are off by default.

create table app_private.fakka_monitor (
  singleton   boolean primary key default true check (singleton),
  last_run_at timestamptz,
  webhook_url text
);
insert into app_private.fakka_monitor default values;

create table app_private.fakka_alerts (
  id           bigint generated always as identity primary key,
  kind         text not null check (kind in
    ('wallet_mismatch', 'reward_stuck', 'delivery_stopped', 'evidence_unresolved', 'check_failed')),
  opened_at    timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  resolved_at  timestamptz,
  detail       jsonb not null default '{}'::jsonb,
  notified_at  timestamptz
);
create unique index fakka_alerts_one_open on app_private.fakka_alerts(kind) where resolved_at is null;
create index fakka_alerts_recent on app_private.fakka_alerts(opened_at desc);
alter table app_private.fakka_monitor enable row level security;
alter table app_private.fakka_alerts enable row level security;
revoke all on app_private.fakka_monitor, app_private.fakka_alerts from public, anon, authenticated;

-- Returns the problems found right now as (kind, detail). One failing check becomes its own alert
-- instead of hiding the others.
create or replace function app_private.fakka_findings()
returns table(kind text, detail jsonb) language plpgsql security definer set search_path = '' as $$
declare
  n bigint;
  oldest timestamptz;
  dispatch_on boolean;
  last_ok timestamptz;
  job_active boolean;
begin
  begin
    select count(*) into n from app_private.reconcile_wallets();
    if n > 0 then
      kind := 'wallet_mismatch';
      detail := jsonb_build_object('wallets', n,
        'sample', (select coalesce(jsonb_agg(jsonb_build_object('profile_id', r.profile_id, 'problem', r.problem)), '[]'::jsonb)
                   from (select * from app_private.reconcile_wallets() limit 5) r));
      return next;
    end if;
  exception when others then
    kind := 'check_failed'; detail := jsonb_build_object('check', 'wallets', 'error', sqlerrm); return next;
  end;

  begin
    select exists (select from app_private.match_rollout where dispatch) into dispatch_on;
    if dispatch_on then
      select min(completed_at), count(*) into oldest, n from app_private.pending_match_rewards;
      if oldest < now() - interval '10 minutes' then
        kind := 'reward_stuck';
        detail := jsonb_build_object('pending', n, 'oldest_completed_at', oldest);
        return next;
      end if;
      select count(*) into n from app_private.match_participation
        where (bot_free is null or human is null or submitted is null) and completed_at < now() - interval '10 minutes';
      if n > 0 then
        kind := 'evidence_unresolved'; detail := jsonb_build_object('rows', n); return next;
      end if;
      -- The delivery job must exist, be active, and have succeeded within the last 5 minutes.
      if to_regclass('cron.job') is not null then
        execute $q$select coalesce(bool_or(active), false) from cron.job where jobname = 'fakka-match-delivery'$q$ into job_active;
        execute $q$select max(d.start_time) from cron.job_run_details d join cron.job j on j.jobid = d.jobid
                   where j.jobname = 'fakka-match-delivery' and d.status = 'succeeded'$q$ into last_ok;
        if not job_active or last_ok is null or last_ok < now() - interval '5 minutes' then
          kind := 'delivery_stopped';
          detail := jsonb_build_object('job_active', job_active, 'last_success_at', last_ok);
          return next;
        end if;
      end if;
    end if;
  exception when others then
    kind := 'check_failed'; detail := jsonb_build_object('check', 'delivery', 'error', sqlerrm); return next;
  end;
end;
$$;

create or replace function app_private.run_fakka_health_check()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  f record;
  a record;
  url text;
  open_count integer := 0;
begin
  create temp table if not exists fakka_found(kind text primary key, detail jsonb) on commit drop;
  delete from fakka_found;
  insert into fakka_found select distinct on (kind) kind, detail from app_private.fakka_findings();

  update app_private.fakka_alerts x set resolved_at = now()
   where x.resolved_at is null and not exists (select from fakka_found g where g.kind = x.kind);

  for f in select * from fakka_found loop
    insert into app_private.fakka_alerts(kind, detail) values (f.kind, f.detail)
    on conflict (kind) where resolved_at is null
    do update set last_seen_at = now(), detail = excluded.detail;
    open_count := open_count + 1;
  end loop;

  update app_private.fakka_monitor set last_run_at = now();

  select webhook_url into url from app_private.fakka_monitor;
  if url is not null and exists (select from pg_extension where extname = 'pg_net') then
    for a in select * from app_private.fakka_alerts where resolved_at is null and notified_at is null loop
      begin
        execute 'select net.http_post(url := $1, body := $2)'
          using url, jsonb_build_object('text', 'فكّة: ' || a.kind, 'content', 'فكّة: ' || a.kind, 'detail', a.detail);
        update app_private.fakka_alerts set notified_at = now() where id = a.id;
      exception when others then null;
      end;
    end loop;
  end if;
  return open_count;
end;
$$;
revoke all on function app_private.fakka_findings(), app_private.run_fakka_health_check() from public, anon, authenticated;

-- Admin view: open alerts, the last ten closed ones, and whether the monitor itself is still running.
create or replace function public.admin_fakka_health()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m app_private.fakka_monitor;
begin
  perform app_private.require_admin();
  select * into m from app_private.fakka_monitor;
  return jsonb_build_object(
    'last_run_at', m.last_run_at,
    'monitor_stale', m.last_run_at is null or m.last_run_at < now() - interval '15 minutes',
    'webhook_set', m.webhook_url is not null,
    'open', coalesce((select jsonb_agg(jsonb_build_object('kind', a.kind, 'opened_at', a.opened_at,
        'last_seen_at', a.last_seen_at, 'detail', a.detail) order by a.opened_at)
        from app_private.fakka_alerts a where a.resolved_at is null), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('kind', r.kind, 'opened_at', r.opened_at,
        'resolved_at', r.resolved_at) order by r.resolved_at desc)
        from (select * from app_private.fakka_alerts where resolved_at is not null
              order by resolved_at desc limit 10) r), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_fakka_health() from public, anon;
grant execute on function public.admin_fakka_health() to authenticated;

do $$
begin
  if exists (select from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('fakka-health-check', '*/5 * * * *', 'select app_private.run_fakka_health_check()');
  end if;
end;
$$;
