-- The Hollow audit fixes (DESIGN.md sections 2, 5, 9): par-time clock, loss anti-farm gate,
-- critter-only affinity, Lantern Oil scored-time buyback. Numbers come from DESIGN.md; change them there first.

-- 1) The timer counts up; there is no timeout. finish_game scores speed against a par of 8:00 (480s)
--    instead of a 5:00 deadline. Lantern Oil buys back 30s of scored time per copy used.
alter table public.game_results
  add column oil_seconds integer not null default 0 check (oil_seconds >= 0);

-- One award per game id. Win: 20 + par-time bonus 0-10, times Glint. Loss: 6 + Rill, but losses under
-- 30s are flagged and pay nothing. Wins under 60s are flagged, not paid. Duration is measured here;
-- the phone reports nothing but won.
create or replace function public.finish_game(p_user_id uuid, p_game_id uuid, p_won boolean)
returns table (glimmer_awarded integer, flagged boolean, glimmer integer)
language plpgsql set search_path = '' as $$
declare
  v_par constant integer := 480; -- par time 8:00; speed is scored, never a deadline
  v_started timestamptz;
  v_won boolean;
  v_duration integer;
  v_oil integer;
  v_clock_speed numeric;
  v_clock_remaining numeric;
  v_bonus integer := 0;
  v_level integer;
  v_award integer := 0;
  v_flagged boolean := false;
  v_glimmer integer;
begin
  select g.created_at, g.won, g.oil_seconds into v_started, v_won, v_oil
  from public.game_results g where g.id = p_game_id and g.user_id = p_user_id for update;
  if not found then raise exception 'game_not_found'; end if;
  if v_won is not null then raise exception 'game_already_finished'; end if;

  v_duration := greatest(0, floor(extract(epoch from (now() - v_started))))::integer;

  if p_won then
    if v_duration < 60 then
      v_flagged := true;
    else
      v_clock_speed := 1 - 0.05 * public.boon_level(p_user_id, 'deep_time'); -- Moss 0.95x / 0.90x / 0.85x / 0.80x
      v_clock_remaining := greatest(0, v_par - (v_duration - v_oil) * v_clock_speed);
      v_bonus := least(10, round(10 * v_clock_remaining / v_par)::integer);
      v_level := public.boon_level(p_user_id, 'glintsense');
      v_award := round((20 + v_bonus) * (1 + 0.05 * v_level))::integer; -- Glint 1.05x / 1.10x / 1.15x / 1.20x
    end if;
  else
    if v_duration < 30 then
      v_flagged := true; -- instant-loss farming pays nothing
    else
      v_level := public.boon_level(p_user_id, 'forager');
      v_award := 6 + 2 * v_level; -- Rill +2 / +4 / +6 / +8
    end if;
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
revoke execute on function public.finish_game(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.finish_game(uuid, uuid, boolean) to service_role;

-- 2) Affinity is for Fae'yote only: an item card can no longer be "leveled".
create or replace function public.level_affinity(p_user_id uuid, p_card_id uuid) returns integer
language plpgsql set search_path = '' as $$
declare
  v_kind text;
  v_copies integer;
  v_level integer;
begin
  select c.kind into v_kind from public.hollow_cards c where c.id = p_card_id;
  if not found or v_kind <> 'critter' then raise exception 'not_a_critter'; end if;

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
revoke execute on function public.level_affinity(uuid, uuid) from public, anon, authenticated;
grant execute on function public.level_affinity(uuid, uuid) to service_role;

-- 3) Consumables: unchanged, except Lantern Oil now records its 30s buyback on the game row.
create or replace function public.use_item(p_user_id uuid, p_game_id uuid, p_card_id uuid) returns text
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

  if v_boon = 'extra_time' then
    update public.game_results g set oil_seconds = g.oil_seconds + 30 where g.id = p_game_id;
  end if;
  return v_boon;
end;
$$;
revoke execute on function public.use_item(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.use_item(uuid, uuid, uuid) to service_role;
