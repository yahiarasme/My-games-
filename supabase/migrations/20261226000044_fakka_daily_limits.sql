-- فكّة A07 (#84): server-authoritative Africa/Cairo day buckets and remaining daily counters.
-- Spec: docs/economy/contracts.md "Day buckets and quotas". Rollout stays off: no code increments
-- the counters yet (#85 settlement and #113 ad reservation will, under the contract's lock order).
--
-- Rules implemented here:
--   * day = (event_at AT TIME ZONE 'Africa/Cairo')::date, using timezone rules, never a fixed offset
--   * reset = first instant of the next local date (a 23 or 25 hour day around Egypt's DST changes)
--   * a delayed event uses its own stored event time, so it reads the counters of its ORIGINAL day,
--     never the worker's or the transaction's current day

create or replace function app_private.cairo_day(p_at timestamptz)
returns date language sql stable set search_path = '' as $$
  select (p_at at time zone 'Africa/Cairo')::date
$$;

-- First instant of local date p_day (if local midnight does not exist, the first existing instant).
create or replace function app_private.cairo_day_start(p_day date)
returns timestamptz language sql stable set search_path = '' as $$
  select p_day::timestamp at time zone 'Africa/Cairo'
$$;

-- Instant at which the bucket containing p_at ends and the next one begins.
create or replace function app_private.cairo_next_reset(p_at timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
  select app_private.cairo_day_start(app_private.cairo_day(p_at) + 1)
$$;

create table public.wallet_daily_usage (
  profile_id   uuid not null references public.player_profiles(id),
  day          date not null,
  games_used   integer not null default 0 check (games_used between 0 and 5),
  wins_used    integer not null default 0 check (wins_used between 0 and 3),
  ads_used     integer not null default 0 check (ads_used >= 0),
  ads_reserved integer not null default 0 check (ads_reserved >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (profile_id, day),
  -- verified successes plus live reservations never exceed the shared five slots
  check (ads_used + ads_reserved <= 5)
);
alter table public.wallet_daily_usage enable row level security;
revoke all on public.wallet_daily_usage from public, anon, authenticated;

-- Remaining counters for the bucket that contains p_event_at. A missing row reads as zero used and
-- creates nothing. Pass the stored event time (match completed_at, ad reservation time), not now().
create or replace function app_private.daily_limits(p_profile uuid, p_event_at timestamptz default now())
returns jsonb language sql stable security definer set search_path = '' as $$
  with d as (select app_private.cairo_day(p_event_at) as day),
       u as (select coalesce(x.games_used, 0) g, coalesce(x.wins_used, 0) w,
                    coalesce(x.ads_used, 0) a, coalesce(x.ads_reserved, 0) r
               from d left join public.wallet_daily_usage x on x.profile_id = p_profile and x.day = d.day)
  select jsonb_build_object(
    'day', d.day,
    'reset_at', app_private.cairo_day_start(d.day + 1),
    'is_current', d.day = app_private.cairo_day(now()),
    'games', jsonb_build_object('used', u.g, 'limit', 5, 'remaining', 5 - u.g),
    'wins',  jsonb_build_object('used', u.w, 'limit', 3, 'remaining', 3 - u.w),
    'ads',   jsonb_build_object('used', u.a, 'reserved', u.r, 'limit', 5, 'remaining', greatest(5 - u.a - u.r, 0)))
  from d, u
$$;

-- Owner view of today's counters. Server time only: the client supplies nothing.
create or replace function public.get_daily_limits()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  return app_private.daily_limits(app_private.require_uid(), now());
end;
$$;

revoke all on function app_private.cairo_day(timestamptz), app_private.cairo_day_start(date),
  app_private.cairo_next_reset(timestamptz), app_private.daily_limits(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.get_daily_limits() from public, anon;
grant execute on function public.get_daily_limits() to authenticated;
