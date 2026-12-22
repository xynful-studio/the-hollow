-- The Hollow v0. Every number below is copied from DESIGN.md sections 2 and 4; change them there first.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  avatar text not null check (avatar in ('flame', 'leaf', 'moon', 'star', 'drop', 'mountain')),
  glimmer integer not null default 150 check (glimmer >= 0), -- signup bonus: 150
  pulls_since_rare integer not null default 0 check (pulls_since_rare >= 0),
  last_energy_at timestamptz not null default (now() - interval '100 minutes'), -- starts with 5 Lanterns
  created_at timestamptz not null default now()
);

create table public.hollow_cards (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null check (kind in ('critter', 'item')),
  rarity text not null check (rarity in ('common', 'uncommon', 'rare')),
  boon_key text not null,
  art_url text,
  active boolean not null default true
);

create table public.user_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  card_id uuid not null references public.hollow_cards (id),
  copies integer not null default 0 check (copies >= 0),
  unique (user_id, card_id)
);
create index user_cards_card_id_idx on public.user_cards (card_id);

create table public.affinity_levels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  card_id uuid not null references public.hollow_cards (id),
  level integer not null check (level between 1 and 4),
  unique (user_id, card_id)
);
create index affinity_levels_card_id_idx on public.affinity_levels (card_id);

-- A row is a game: won is null while it is being played.
create table public.game_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  won boolean,
  duration_seconds integer check (duration_seconds >= 0),
  glimmer_awarded integer not null default 0 check (glimmer_awarded >= 0),
  flagged boolean not null default false,
  created_at timestamptz not null default now()
);
create index game_results_user_created_idx on public.game_results (user_id, created_at desc);

create table public.descents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  card_id uuid not null references public.hollow_cards (id),
  created_at timestamptz not null default now()
);
create index descents_user_created_idx on public.descents (user_id, created_at desc);
create index descents_card_id_idx on public.descents (card_id);

create table public.daily_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  claimed_on date not null,
  unique (user_id, claimed_on)
);

-- Read-only for signed-in players; all writes go through the service-role functions below.
alter table public.profiles enable row level security;
alter table public.hollow_cards enable row level security;
alter table public.user_cards enable row level security;
alter table public.affinity_levels enable row level security;
alter table public.game_results enable row level security;
alter table public.descents enable row level security;
alter table public.daily_claims enable row level security;

revoke all on public.profiles, public.hollow_cards, public.user_cards, public.affinity_levels,
  public.game_results, public.descents, public.daily_claims from anon, authenticated;
grant select on public.profiles, public.hollow_cards, public.user_cards, public.affinity_levels,
  public.game_results, public.descents, public.daily_claims to authenticated;
grant all on public.profiles, public.hollow_cards, public.user_cards, public.affinity_levels,
  public.game_results, public.descents, public.daily_claims to service_role;

create policy "Players read their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Players read the card list" on public.hollow_cards
  for select to authenticated using (true);
create policy "Players read their own cards" on public.user_cards
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Players read their own affinity" on public.affinity_levels
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Players read their own games" on public.game_results
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Players read their own descents" on public.descents
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Players read their own daily claims" on public.daily_claims
  for select to authenticated using (user_id = (select auth.uid()));

-- Season 1 pool (DESIGN.md section 3). Art is a placeholder until real art lands.
insert into public.hollow_cards (name, kind, rarity, boon_key) values
  ('Flick', 'critter', 'common', 'peek'),
  ('Rill', 'critter', 'common', 'forager'),
  ('Echo Thread', 'item', 'common', 'undo'),
  ('Moss', 'critter', 'uncommon', 'deep_time'),
  ('Glint', 'critter', 'uncommon', 'glintsense'),
  ('Lantern Oil', 'item', 'uncommon', 'add_30_seconds'),
  ('Soot', 'critter', 'rare', 'wildcard');

-- A profile for every new account, from the name and avatar chosen at sign-up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 24);
  v_avatar text := new.raw_user_meta_data ->> 'avatar';
begin
  if v_avatar is null or v_avatar not in ('flame', 'leaf', 'moon', 'star', 'drop', 'mountain') then
    v_avatar := 'flame';
  end if;
  insert into public.profiles (id, display_name, avatar)
  values (new.id, coalesce(v_name, 'Wanderer'), v_avatar)
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Lanterns: 5 max, 1 per 20 minutes, derived from last_energy_at.
create function public.current_lanterns(p_last_energy_at timestamptz) returns integer
language sql stable set search_path = '' as $$
  select least(5, greatest(0, floor(extract(epoch from (now() - p_last_energy_at)) / 1200)))::integer;
$$;
revoke execute on function public.current_lanterns(timestamptz) from public, anon;
grant execute on function public.current_lanterns(timestamptz) to authenticated, service_role;

-- A player's level for a boon: 0 when the card is not owned, else 1–4.
create function public.boon_level(p_user_id uuid, p_boon_key text) returns integer
language sql stable set search_path = '' as $$
  select coalesce((
    select coalesce(a.level, 1)
    from public.user_cards uc
    join public.hollow_cards c on c.id = uc.card_id
    left join public.affinity_levels a on a.user_id = uc.user_id and a.card_id = uc.card_id
    where uc.user_id = p_user_id and c.boon_key = p_boon_key and uc.copies >= 1
    limit 1
  ), 0);
$$;
revoke execute on function public.boon_level(uuid, text) from public, anon, authenticated;
grant execute on function public.boon_level(uuid, text) to service_role;

create function public.start_game(p_user_id uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_last timestamptz;
  v_lanterns integer;
  v_game_id uuid;
begin
  select last_energy_at into v_last from public.profiles where id = p_user_id for update;
  if not found then raise exception 'profile_not_found'; end if;
  v_lanterns := public.current_lanterns(v_last);
  if v_lanterns < 1 then raise exception 'no_lanterns'; end if;
  if v_lanterns >= 5 then
    v_last := now() - interval '80 minutes'; -- 4 Lanterns left, next one in 20 minutes
  else
    v_last := v_last + interval '20 minutes';
  end if;
  update public.profiles set last_energy_at = v_last where id = p_user_id;
  insert into public.game_results (user_id) values (p_user_id) returning id into v_game_id;
  return v_game_id;
end;
$$;

-- One award per game id. Win: 20 + time bonus 0–10, times Glint. Loss: 6 + Rill. Wins under 60s are flagged, not paid.
create function public.finish_game(
  p_user_id uuid, p_game_id uuid, p_won boolean, p_clock_remaining_seconds integer, p_clock_total_seconds integer
) returns table (glimmer_awarded integer, flagged boolean, glimmer integer)
language plpgsql set search_path = '' as $$
declare
  v_started timestamptz;
  v_won boolean;
  v_duration integer;
  v_bonus integer := 0;
  v_level integer;
  v_award integer := 0;
  v_flagged boolean := false;
  v_glimmer integer;
begin
  select g.created_at, g.won into v_started, v_won
  from public.game_results g where g.id = p_game_id and g.user_id = p_user_id for update;
  if not found then raise exception 'game_not_found'; end if;
  if v_won is not null then raise exception 'game_already_finished'; end if;

  v_duration := greatest(0, floor(extract(epoch from (now() - v_started))))::integer;

  if p_won then
    if v_duration < 60 then
      v_flagged := true;
    else
      if p_clock_total_seconds > 0 then
        v_bonus := round(10.0 * least(greatest(coalesce(p_clock_remaining_seconds, 0), 0), p_clock_total_seconds)
                         / p_clock_total_seconds)::integer;
      end if;
      v_level := public.boon_level(p_user_id, 'glintsense');
      v_award := round((20 + v_bonus) * (1 + 0.05 * v_level))::integer; -- Glint 1.05x / 1.10x / 1.15x / 1.20x
    end if;
  else
    v_level := public.boon_level(p_user_id, 'forager');
    v_award := 6 + 2 * v_level; -- Rill +2 / +4 / +6 / +8
  end if;

  update public.game_results g
  set won = p_won, duration_seconds = v_duration, glimmer_awarded = v_award, flagged = v_flagged
  where g.id = p_game_id;

  update public.profiles p set glimmer = p.glimmer + v_award where p.id = p_user_id
  returning p.glimmer into v_glimmer;
  if not found then raise exception 'profile_not_found'; end if;

  return query select v_award, v_flagged, v_glimmer;
end;
$$;

-- Descent: 150 Glimmer; common 55 / uncommon 30 / rare 15, uniform within rarity; rare guaranteed within 15.
create function public.open_descent(p_user_id uuid)
returns table (card_id uuid, glimmer integer, pulls_since_rare integer)
language plpgsql set search_path = '' as $$
declare
  v_glimmer integer;
  v_pulls integer;
  v_roll double precision;
  v_rarity text;
  v_card_id uuid;
begin
  select p.glimmer, p.pulls_since_rare into v_glimmer, v_pulls
  from public.profiles p where p.id = p_user_id for update;
  if not found then raise exception 'profile_not_found'; end if;
  if v_glimmer < 150 then raise exception 'not_enough_glimmer'; end if;

  if v_pulls >= 14 then
    v_rarity := 'rare';
  else
    v_roll := random();
    v_rarity := case when v_roll < 0.55 then 'common' when v_roll < 0.85 then 'uncommon' else 'rare' end;
  end if;

  select c.id into v_card_id from public.hollow_cards c
  where c.active and c.rarity = v_rarity order by random() limit 1;
  if v_card_id is null then raise exception 'empty_pool'; end if;

  v_glimmer := v_glimmer - 150;
  v_pulls := case when v_rarity = 'rare' then 0 else v_pulls + 1 end;
  update public.profiles p set glimmer = v_glimmer, pulls_since_rare = v_pulls where p.id = p_user_id;

  insert into public.descents (user_id, card_id) values (p_user_id, v_card_id);
  insert into public.user_cards as uc (user_id, card_id, copies) values (p_user_id, v_card_id, 1)
  on conflict (user_id, card_id) do update set copies = uc.copies + 1;

  return query select v_card_id, v_glimmer, v_pulls;
end;
$$;

-- Affinity: burn 1 duplicate for +1 level, max 4; the last copy is never burned.
create function public.level_affinity(p_user_id uuid, p_card_id uuid) returns integer
language plpgsql set search_path = '' as $$
declare
  v_copies integer;
  v_level integer;
begin
  select uc.copies into v_copies from public.user_cards uc
  where uc.user_id = p_user_id and uc.card_id = p_card_id for update;
  if not found then raise exception 'card_not_owned'; end if;
  if v_copies < 2 then raise exception 'no_duplicate'; end if;

  select a.level into v_level from public.affinity_levels a
  where a.user_id = p_user_id and a.card_id = p_card_id for update;
  v_level := coalesce(v_level, 1);
  if v_level >= 4 then raise exception 'max_level'; end if;
  v_level := v_level + 1;

  update public.user_cards uc set copies = uc.copies - 1 where uc.user_id = p_user_id and uc.card_id = p_card_id;
  insert into public.affinity_levels as a (user_id, card_id, level) values (p_user_id, p_card_id, v_level)
  on conflict (user_id, card_id) do update set level = excluded.level;
  return v_level;
end;
$$;

-- Daily login: +20 Glimmer, once per UTC day. Returns whether it was claimed now, and the balance.
create function public.claim_daily(p_user_id uuid) returns table (claimed boolean, glimmer integer)
language plpgsql set search_path = '' as $$
declare
  v_rows integer;
  v_glimmer integer;
begin
  select p.glimmer into v_glimmer from public.profiles p where p.id = p_user_id for update;
  if not found then raise exception 'profile_not_found'; end if;
  insert into public.daily_claims (user_id, claimed_on)
  values (p_user_id, (now() at time zone 'utc')::date)
  on conflict (user_id, claimed_on) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 1 then
    v_glimmer := v_glimmer + 20;
    update public.profiles p set glimmer = v_glimmer where p.id = p_user_id;
  end if;
  return query select v_rows = 1, v_glimmer;
end;
$$;

-- Consumables: spend one copy of an item during the player's own unfinished game. Returns the item's boon key.
create function public.use_item(p_user_id uuid, p_game_id uuid, p_card_id uuid) returns text
language plpgsql set search_path = '' as $$
declare
  v_won boolean;
  v_kind text;
  v_boon text;
  v_copies integer;
begin
  select g.won into v_won from public.game_results g
  where g.id = p_game_id and g.user_id = p_user_id for update;
  if not found then raise exception 'game_not_found'; end if;
  if v_won is not null then raise exception 'game_already_finished'; end if;

  select c.kind, c.boon_key into v_kind, v_boon from public.hollow_cards c where c.id = p_card_id;
  if not found or v_kind <> 'item' then raise exception 'not_an_item'; end if;

  select uc.copies into v_copies from public.user_cards uc
  where uc.user_id = p_user_id and uc.card_id = p_card_id for update;
  if not found or v_copies < 1 then raise exception 'no_copies'; end if;

  update public.user_cards uc set copies = uc.copies - 1 where uc.user_id = p_user_id and uc.card_id = p_card_id;
  return v_boon;
end;
$$;

revoke execute on function public.start_game(uuid) from public, anon, authenticated;
revoke execute on function public.finish_game(uuid, uuid, boolean, integer, integer) from public, anon, authenticated;
revoke execute on function public.open_descent(uuid) from public, anon, authenticated;
revoke execute on function public.level_affinity(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.claim_daily(uuid) from public, anon, authenticated;
revoke execute on function public.use_item(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.start_game(uuid) to service_role;
grant execute on function public.finish_game(uuid, uuid, boolean, integer, integer) to service_role;
grant execute on function public.open_descent(uuid) to service_role;
grant execute on function public.level_affinity(uuid, uuid) to service_role;
grant execute on function public.claim_daily(uuid) to service_role;
grant execute on function public.use_item(uuid, uuid, uuid) to service_role;