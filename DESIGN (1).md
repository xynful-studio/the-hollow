# The Hollow — v0 Design Doc

Companion-gacha solitaire app. Descend into The Hollow, play Klondike, earn Glimmer, spend it on Descents to pull Fae'yote companions and item cards whose boons change the game. Public-facing naming is sanitized; internal lore names stay in canon docs, not in this repo.

This doc is the source of truth. Economy numbers are **locked**; tune them only by editing this file and re-running the sim.

## 1. V0 scope

**In:** email auth + profile, Klondike solitaire (draw-1, par-time scoring), Lantern energy, Glimmer economy, Descent gacha (8-slot Season 1 pool), collection view, affinity leveling from dupes, Glimmer item shop (known items only).

**Out (do not build in v0):** real-money payments, ads, season pass, extra minigames, trading, social.

## 2. Locked economy numbers

| Thing | Value |
| --- | --- |
| Energy | 5 Lanterns max, regen 1 per 20 min |
| Win reward | 20 Glimmer + time bonus 0–10 (par-time scoring, section 5) |
| Loss reward | 6 Glimmer (plus Rill boon); losses under 30s pay 0 and are flagged |
| Daily login | +20 Glimmer, once per UTC day |
| Descent (pull) cost | 150 Glimmer |
| Echo Thread (shop) | 30 Glimmer |
| Lantern Oil (shop) | 10 Glimmer |
| Signup bonus | 150 Glimmer (first Descent is immediate) |
| Rarity weights | common 55% / uncommon 30% / rare 15%, uniform within rarity |
| Pity | rare guaranteed within 15 Descents since last rare |
| Affinity | burn 1 duplicate → +1 level, max L4, permanent |

Shop prices live in `hollow_cards.glimmer_price` (migration 0003) and are mirrored in `expo/lib/economy.ts`; change all three places together.

**30-day Monte Carlo (1000 runs, win rates 25% casual / 35% engaged):**

| Player | Descents/30d | Critters owned | Full set | Soot (rare) median day |
| --- | --- | --- | --- | --- |
| Casual (2 sessions, ~6 games/day) | 16.7 | 4.60 / 5 | 65% | day 9 |
| Engaged (3 sessions, ~12 games/day) | 35.5 | 4.95 / 5 | 95% | day 5 |

Sim run at the 7-card pool, before Skein (8th card, second rare) was added 2026-12-24. Re-sim before publishing odds or opening Season 2.

## 3. Season 1 pool (8 slots)

| Card | Kind | Rarity | Boon |
| --- | --- | --- | --- |
| Flick | Fae'yote | Common | **Peek**: reveal top card of the draw pile, N times per game |
| Rill | Fae'yote | Common | **Forager**: +Glimmer on losses |
| Echo Thread | Item | Common | Consumable: undo one move |
| Moss | Fae'yote | Uncommon | **Deep Time**: the game's scored time ticks slower |
| Glint | Fae'yote | Uncommon | **Glintsense**: +Glimmer from wins |
| Lantern Oil | Item | Uncommon | Consumable: shave 30s off the game's scored time |
| Soot | Fae'yote | Rare | **Wildcard**: start each game with a free Joker (wild card) |
| Skein | Fae'yote | Rare | **Unweave**: free undos, one per level, each game, spent before any Echo Thread |

**NPCs (not pullable):** Baru, the elder who reads the signs, is the face of the app: tutorial voice and greeting portrait on the Play page, and he keeps the shop's shelf. Lati, the mole-blooded digger, operates the Descent: his tunnel is the pull animation. Static flavor in v0 (portrait + one line each), no mechanics.

## 4. Boon spec — `src/lib/effects.ts` (hand-coded)

Pure functions, no I/O, fully unit-tested. `computeBoons(owned: OwnedCard[])` returns an `ActiveBoons` object consumed by the game UI:

| Boon | L1 | L2 | L3 | L4 |
| --- | --- | --- | --- | --- |
| Flick peeks | 1 | 2 | 3 | 4 |
| Rill loss Glimmer | +2 | +4 | +6 | +8 |
| Moss scored-time speed | 0.95x | 0.90x | 0.85x | 0.80x |
| Glint win multiplier | 1.05x | 1.10x | 1.15x | 1.20x |
| Soot jokers | 1 | 1 | 1 | 2 |
| Skein free undos | 1 | 2 | 3 | 4 |

Item consumables (Echo Thread, Lantern Oil) are spent from `user_cards` copies during a game; the client requests the effect, the server decrements the copy atomically. Skein's undos, like Flick's peeks, are passive per-game budgets tracked by the phone; an Echo Thread copy is spent server-side only once hers run out.

## 5. Solitaire spec — `src/lib/solitaire.ts` (hand-coded)

Klondike, draw-1, seeded shuffle. **No timeout: the timer counts up**; a game takes as long as it takes. Speed is scored, not enforced, against a par of **8:00**: time bonus = `round(10 * max(0, par - (duration - oilSeconds) * Moss speed) / par)`, capped at 10. Moss L4 makes scored time run at 0.80x; each Lantern Oil shaves 30 seconds of scored time. Win = all four foundations complete. The server measures duration itself and computes the bonus; the phone reports nothing but won.

```ts
function newGame(seed: number, boons: ActiveBoons): GameState
function validMoves(state: GameState): Move[]
function applyMove(state: GameState, move: Move): Result<GameState>  // ok | error
function isWin(state: GameState): boolean
```

Rules live here and nowhere else. Lovable never writes game rules; the UI only renders state and calls these functions.

## 6. Data model & server rules

Same verified patterns as tiny-atelier-xyn: atomic Postgres functions, `FOR UPDATE` row locks, service-role-only writes, RLS read-only for authenticated, CHECK constraints, all writes revoked from anon/authenticated.

- `profiles`: display_name, avatar, **glimmer int >= 0**, **pulls_since_rare int >= 0**, energy tracked via `last_energy_at` timestamp (regen computed server-side, capped at 5)
- `hollow_cards`: name, kind (critter|item), rarity, boon_key, art_url, active, **glimmer_price int >= 0 (null = not for sale)**
- `user_cards`: user_id + card_id unique, copies int >= 0
- `affinity_levels`: user_id + card_id unique, level 1–4 CHECK
- `game_results`: user_id, won, duration_seconds, glimmer_awarded, oil_seconds, created_at
- `descents`: user_id, card_id, created_at (history + pity audit)
- `daily_claims`: user_id + claimed_on unique

**Atomic functions (service role only):** `start_game` (checks Lanterns, returns game id), `finish_game` (one award per game id, wins under 60s flagged, Glimmer computed server-side from the rules table), `open_descent` (pity logic inside, updates glimmer + pulls_since_rare in one transaction), `level_affinity` (consumes a dupe copy + upserts level, last-copy and max-level guarded, critters only), `claim_daily`, `use_item` (tracks Lantern Oil's 30s scored-time buyback per game), `buy_item` (spends Glimmer, grants an item copy, price read from the card row; refuses `not_for_sale` and `not_enough_glimmer`).

Card art rides in the app bundle (the Baru/Lati pattern), keyed by boon key; `art_url` stays null in v0.

## 7. Build split: credits vs hand-code

| Lovable credits | Hand-coded (free, GitHub web editor) |
| --- | --- |
| Scaffold, auth, Supabase schema + RLS + atomic functions, seeded pool, page shells, UI wiring | `solitaire.ts`, `effects.ts`, vitest suites, economy constants, DESIGN.md itself |

Never ask Lovable to: invent or change economy numbers, write solitaire rules, edit `supabase/migrations` or `drizzle/`, or do cosmetic passes while the loop is broken.

## 8. Lovable prompts

**Prompt A (the big spend, run first):**

> Build "The Hollow", a cozy solitaire companion-gacha app. Stack: TanStack Start + TypeScript + Drizzle + Tailwind/shadcn on managed Supabase, same conventions as a standard Lovable project. Email auth with display name + fixed avatar set. Implement the database schema, RLS, and atomic server functions exactly as specified in DESIGN.md sections 2–6 (I will add DESIGN.md to the repo; follow it, do not invent or modify any economy numbers, rarity weights, or boon values). Seed the 7 Season 1 cards from DESIGN.md section 3 with placeholder art. Static NPC flavor: Baru's portrait and one greeting line on the Play page, Lati's portrait on the Descent page (no mechanics). Pages: Play (empty shell), Descent (empty shell), Collection (grid of owned cards). Profile shows Glimmer and Lanterns. Pure game logic will be hand-added by me later in src/lib — create the folder and leave it empty. Do not implement solitaire rules.

**Prompt B (after hand-coding lands):**

> Wire the Play page to the hand-coded engine in src/lib/solitaire.ts and src/lib/effects.ts (do not modify those files). Play flow: start_game server call → play a Klondike round with drag-and-drop, a count-up timer, active boon indicators, consumable item buttons → finish_game server call → Glimmer toast. Descent page: spend 150 Glimmer via open_descent, card-flip reveal animation, pity counter shown after 10+ pulls since last rare. Collection: card grid with copies badge, affinity level pips, burn-dupe-to-level button using level_affinity. Daily login bonus banner via claim_daily.

**Order:** Prompt A → hand-code engine + tests → Prompt B → playtest → hand-code fixes.

## 9. Anti-cheat (v0, deliberately light)

Server issues game ids; one reward claim per id. Wins under 60s and losses under 30s are flagged, not paid. All Glimmer math happens server-side from the locked rules table. Full move-log validation is a later hardening step, not v0.

## 10. Roadmap to money (post-v0)

1. Rewarded ads: watch one, refill Lanterns (highest ROI, no compliance burden)
2. Item shop priced in Glimmer — shipped in migration 0003; cosmetics (card backs, den decorations, lantern styles) restock it later
3. Season pass (~$4.99/mo): cosmetic track + one **guaranteed** featured Fae'yote
4. Hollow den decoration (port the ATC decorating stack: L2 shimmer, L3 border, L4 glow)
5. Season 2 pool expansion + community art submissions (same review pipeline as the ATC app)

**Legal stance:** every pull is earned in-game; no purchase ever directly yields a random reward. If a future feature creates a paid path to randomness, publish odds per Apple/Google policy before shipping it.

## 11. Cross-promotion

tiny-atelier-xyn and The Hollow share an art pipeline and an audience. Soft launch cross-links once both loops are live: a Hollow critter cameo in an ATC season, and vice versa.
