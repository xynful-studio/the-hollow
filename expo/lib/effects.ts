// The Hollow — boon math, the phone's copy (DESIGN.md section 4). Keep in lockstep with
// src/lib/effects.ts: the phone displays the same formulas the server scores with.
// boon keys: flick=peek, rill=forager, moss=deep_time, glint=glintsense, soot=wildcard,
// skein=unweave (items echo_thread=undo and lantern_oil=extra_time carry no passive boon).

export interface OwnedCard {
  boonKey: string;
  /** 1–4; an owned card with no affinity row counts as 1. */
  level: number;
}

export interface ActiveBoons {
  /** Flick: draw-pile peeks per game. */
  peeks: number;
  /** Rill: extra Glimmer on a loss. */
  lossBonus: number;
  /** Moss: the speed scored time runs at (1 down to 0.80). */
  clockSpeed: number;
  /** Glint: multiplier on the win reward (1 up to 1.20). */
  winMultiplier: number;
  /** Soot: jokers per game (1 at L1–L3, 2 at L4). */
  jokers: number;
  /** Skein: free undos per game, one per level, spent before any Echo Thread. */
  undos: number;
}

/** The highest affinity level the player owns for one boon key, 0 when unowned. */
export function boonLevel(owned: OwnedCard[], boonKey: string): number {
  let best = 0;
  for (const card of owned) {
    if (card.boonKey === boonKey && card.level > best) best = card.level;
  }
  return best;
}

/** Folds the player's owned Fae'yote into the boons one game starts with. */
export function computeBoons(owned: OwnedCard[]): ActiveBoons {
  const peek = boonLevel(owned, "peek");
  const forager = boonLevel(owned, "forager");
  const deepTime = boonLevel(owned, "deep_time");
  const glintsense = boonLevel(owned, "glintsense");
  const wildcard = boonLevel(owned, "wildcard");
  const unweave = boonLevel(owned, "unweave");
  return {
    peeks: peek,
    lossBonus: 2 * forager,
    clockSpeed: 1 - 0.05 * deepTime,
    winMultiplier: 1 + 0.05 * glintsense,
    jokers: wildcard >= 4 ? 2 : wildcard >= 1 ? 1 : 0,
    undos: unweave,
  };
}
