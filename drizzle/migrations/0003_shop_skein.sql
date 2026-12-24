-- The Hollow: Baru's Glimmer shop + Skein (DESIGN.md sections 2, 3, 4, 6). Prices live
-- in hollow_cards.glimmer_price; change them there (and in DESIGN.md + expo/lib/economy.ts together).

-- 1) Baru's shelf: items for sale carry a Glimmer price. Critters stay null (never for sale);
--    a null price on any card means the shop refuses it.
alter table public.hollow_cards
  add column glimmer_price integer check (glimmer_price is null or glimmer_price >= 0);

update public.hollow_cards set glimmer_price = 30 where boon_key = 'undo';        -- Echo Thread
update public.hollow_cards set glimmer_price = 10 where boon_key = 'extra_time'; -- Lantern Oil

-- 2) Skein, the goat-carp who unweaves fate: Season 1's eighth card and second rare.
--    The pool's rare weight (15%) is unchanged; it now splits evenly between Soot and
--    Skein. Pity (a rare within 15 pulls since the last one) is unchanged. Her art
--    rides in the app bundle, not the database: art_url stays null.
insert into public.hollow_cards (name, kind, rarity, boon_key)
values ('Skein', 'critter', 'rare', 'unweave')
on conflict (name) do nothing;

-- 3) Buying: spend Glimmer, grant an item copy, in one locked transaction. Known items
--    only — the Descent sells chance, the shop never does. The price is read from the
--    card row, so a price change is one UPDATE, not a code change.
create or replace function public.buy_item(p_user_id uuid, p_boon_key text)
returns table (card_id uuid, name text, copies integer, glimmer integer)
language plpgsql set search_path = '' as $$
declare
  v_glimmer integer;
  v_card_id uuid;
  v_name text;
  v_price integer;
  v_copies integer;
begin
  select p.glimmer into v_glimmer from public.profiles p where p.id = p_user_id for update;
  if not found then raise exception 'profile_not_found'; end if;

  select c.id, c.name, c.glimmer_price into v_card_id, v_name, v_price
  from public.hollow_cards c
  where c.boon_key = p_boon_key and c.kind = 'item' and c.active and c.glimmer_price is not null
  limit 1;
  if not found then raise exception 'not_for_sale'; end if;

  if v_glimmer < v_price then raise exception 'not_enough_glimmer'; end if;

  update public.profiles p set glimmer = p.glimmer - v_price where p.id = p_user_id
  returning p.glimmer into v_glimmer;

  insert into public.user_cards as uc (user_id, card_id, copies) values (p_user_id, v_card_id, 1)
  on conflict (user_id, card_id) do update set copies = uc.copies + 1
  returning uc.copies into v_copies;

  return query select v_card_id, v_name, v_copies, v_glimmer;
end;
$$;
revoke execute on function public.buy_item(uuid, text) from public, anon, authenticated;
grant execute on function public.buy_item(uuid, text) to service_role;
