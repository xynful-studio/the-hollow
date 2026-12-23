-- Canonical boon keys: flick=peek, rill=forager, moss=deep_time, glint=glintsense, soot=wildcard, echo_thread=undo, lantern_oil=extra_time.
update public.hollow_cards set boon_key = 'extra_time' where name = 'Lantern Oil';

-- Seconds until the next Lantern; null when all 5 are lit. Same numbers as current_lanterns (5 max, 1 per 20 min).
create function public.seconds_to_next_lantern(p_last_energy_at timestamptz) returns integer
language sql stable set search_path = '' as $$
  select case
    when public.current_lanterns(p_last_energy_at) >= 5 then null
    else greatest(1, ceil(1200 - mod(greatest(0, extract(epoch from (now() - p_last_energy_at)))::numeric, 1200)))::integer
  end;
$$;
revoke execute on function public.seconds_to_next_lantern(timestamptz) from public, anon;
grant execute on function public.seconds_to_next_lantern(timestamptz) to authenticated, service_role;

-- finish_game no longer takes clock values from the phone.
drop function public.finish_game(uuid, uuid, boolean, integer, integer);

-- One award per game id. Win: 20 + time bonus 0–10, times Glint. Loss: 6 + Rill. Wins under 60s are flagged, not paid.
-- Time bonus = round(10 * clockRemaining / clockTotal), with clockTotal the 5:00 base clock and
-- clockRemaining = max(0, clockTotal - duration * clockSpeed); duration is measured here, clockSpeed is Moss's.
create function public.finish_game(p_user_id uuid, p_game_id uuid, p_won boolean)
returns table (glimmer_awarded integer, flagged boolean, glimmer integer)
language plpgsql set search_path = '' as $$
declare
  v_clock_total constant integer := 300; -- base clock 5:00
  v_started timestamptz;
  v_won boolean;
  v_duration integer;
  v_clock_speed numeric;
  v_clock_remaining numeric;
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
      v_clock_speed := 1 - 0.05 * public.boon_level(p_user_id, 'deep_time'); -- Moss 0.95x / 0.90x / 0.85x / 0.80x
      v_clock_remaining := greatest(0, v_clock_total - v_duration * v_clock_speed);
      v_bonus := round(10 * v_clock_remaining / v_clock_total)::integer;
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
revoke execute on function public.finish_game(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.finish_game(uuid, uuid, boolean) to service_role;