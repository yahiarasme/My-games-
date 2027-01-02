-- «اعزم صاحب اللعبة»: a player treats the owner (tea, koshary, kebab, a calf) by a bank or wallet transfer made outside
-- the app. The app only records «I sent it»; the admin checks the money arrived and confirms by hand.
-- A treat never gives Fakka, items, titles or anything that touches play: the player gets a thank-you and nothing else.
-- Off until an admin writes the transfer details and turns it on.
create table app_private.support_settings (
  singleton boolean primary key default true check (singleton),
  enabled   boolean not null default false,
  pay_to    text not null default '' check (char_length(pay_to) <= 120),
  goal      integer check (goal between 1 and 1000000), -- EGP a month; null hides the progress bar
  check (not enabled or pay_to <> '')
);
insert into app_private.support_settings default values;
alter table app_private.support_settings enable row level security;

create table app_private.support_transfers (
  id         uuid primary key,
  profile_id uuid references public.player_profiles(id) on delete set null,
  treat      text not null,
  amount     integer not null check (amount > 0),
  status     text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  thanked_at timestamptz
);
alter table app_private.support_transfers enable row level security;
create index support_transfers_profile_idx on app_private.support_transfers (profile_id);
create index support_transfers_created_idx on app_private.support_transfers (created_at desc);

-- Prices in EGP, in the order they are shown. The client never sends an amount.
create function app_private.support_treats()
returns table (id text, amount integer, pos integer) language sql immutable set search_path = '' as $$
  values ('tea', 40, 1), ('koshary', 100, 2), ('kebab', 300, 3), ('calf', 1000, 4);
$$;

-- This Cairo month's confirmed treats.
create function app_private.support_month()
returns table (raised bigint, supporters bigint) language sql stable security definer set search_path = '' as $$
  select coalesce(sum(t.amount), 0), count(distinct coalesce(t.profile_id, t.id))
    from app_private.support_transfers t
   where t.status = 'confirmed'
     and date_trunc('month', t.created_at at time zone 'Africa/Cairo') = date_trunc('month', now() at time zone 'Africa/Cairo');
$$;

create function public.get_support()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := app_private.require_uid();
  s app_private.support_settings;
  m record;
  v_thanks jsonb;
begin
  select * into s from app_private.support_settings;
  -- A thank-you is owed even if the feature was turned off after the transfer.
  select jsonb_build_object('id', t.id, 'treat', t.treat, 'amount', t.amount) into v_thanks
    from app_private.support_transfers t
   where t.profile_id = v_uid and t.status = 'confirmed' and t.thanked_at is null
   order by t.created_at limit 1;
  if not s.enabled then return jsonb_build_object('enabled', false, 'thanks', v_thanks); end if;
  select * into m from app_private.support_month();
  return jsonb_build_object(
    'enabled', true, 'thanks', v_thanks, 'pay_to', s.pay_to, 'goal', s.goal,
    'raised', m.raised, 'supporters', m.supporters,
    'pending', (select count(*) from app_private.support_transfers t where t.profile_id = v_uid and t.status = 'pending'),
    'treats', (select jsonb_agg(jsonb_build_object('id', x.id, 'amount', x.amount) order by x.pos) from app_private.support_treats() x));
end;
$$;

-- «حوّلت». The id is made on the phone before paying (its first characters go in the transfer note), so a retry is one record.
create function public.send_support(p_id uuid, p_treat text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := app_private.require_uid();
  v_amount integer;
  e app_private.support_transfers;
begin
  select x.amount into v_amount from app_private.support_treats() x where x.id = p_treat;
  if p_id is null or v_amount is null then perform app_private.fail('invalid_request'); end if;
  if not exists (select 1 from public.player_profiles where id = v_uid) then perform app_private.fail('profile_required'); end if;
  -- One player's taps are handled one at a time, so the limit below holds.
  perform pg_advisory_xact_lock(hashtextextended('support:' || v_uid::text, 0));
  select * into e from app_private.support_transfers where id = p_id;
  if found then
    if e.profile_id is distinct from v_uid or e.treat <> p_treat then perform app_private.fail('request_conflict'); end if;
    return;
  end if;
  if not (select enabled from app_private.support_settings) then perform app_private.fail('support_disabled'); end if;
  if (select count(*) from app_private.support_transfers where profile_id = v_uid and status = 'pending') >= 3 then
    perform app_private.fail('support_pending');
  end if;
  insert into app_private.support_transfers (id, profile_id, treat, amount) values (p_id, v_uid, p_treat, v_amount);
end;
$$;

create function public.ack_support_thanks(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := app_private.require_uid();
begin
  update app_private.support_transfers set thanked_at = now()
   where id = p_id and profile_id = v_uid and status = 'confirmed' and thanked_at is null;
end;
$$;

create function public.admin_support()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s app_private.support_settings;
  m record;
begin
  perform app_private.require_admin();
  select * into s from app_private.support_settings;
  select * into m from app_private.support_month();
  return jsonb_build_object(
    'enabled', s.enabled, 'pay_to', s.pay_to, 'goal', s.goal, 'raised', m.raised, 'supporters', m.supporters,
    'transfers', coalesce((
      select jsonb_agg(r order by (r.status = 'pending') desc, r.created_at desc) from (
        select t.id, t.treat, t.amount, t.status, t.created_at, t.decided_at, p.display_name
          from app_private.support_transfers t left join public.player_profiles p on p.id = t.profile_id
         order by (t.status = 'pending') desc, t.created_at desc limit 200) r), '[]'::jsonb));
end;
$$;

create function public.admin_save_support(p_enabled boolean, p_pay_to text, p_goal integer)
returns void language plpgsql security definer set search_path = '' as $$
declare v_pay text := btrim(coalesce(p_pay_to, ''));
begin
  perform app_private.require_admin();
  if p_enabled is null or char_length(v_pay) > 120 or (p_enabled and v_pay = '') or p_goal not between 1 and 1000000 then
    perform app_private.fail('invalid_request');
  end if;
  update app_private.support_settings set enabled = p_enabled, pay_to = v_pay, goal = p_goal where singleton;
  perform app_private.audit('support.settings', 'support', jsonb_build_object('enabled', p_enabled, 'pay_to', v_pay, 'goal', p_goal));
end;
$$;

-- A decision can be corrected: the month's total always follows the current status.
create function public.admin_decide_support(p_id uuid, p_confirm boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_to text := case when p_confirm then 'confirmed' else 'rejected' end;
  v_from text;
begin
  perform app_private.require_admin();
  if p_confirm is null then perform app_private.fail('invalid_request'); end if;
  select status into v_from from app_private.support_transfers where id = p_id for update;
  if not found then perform app_private.fail('not_found'); end if;
  if v_from = v_to then return; end if;
  update app_private.support_transfers set status = v_to, decided_at = now() where id = p_id;
  perform app_private.audit('support.decide', p_id::text, jsonb_build_object('from', v_from, 'to', v_to));
end;
$$;

revoke all on function app_private.support_treats(), app_private.support_month() from public, anon, authenticated;
revoke all on function public.get_support(), public.send_support(uuid, text), public.ack_support_thanks(uuid),
  public.admin_support(), public.admin_save_support(boolean, text, integer), public.admin_decide_support(uuid, boolean) from public, anon;
grant execute on function public.get_support(), public.send_support(uuid, text), public.ack_support_thanks(uuid),
  public.admin_support(), public.admin_save_support(boolean, text, integer), public.admin_decide_support(uuid, boolean) to authenticated;
