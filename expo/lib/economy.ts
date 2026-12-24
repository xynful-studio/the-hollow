// The Hollow — display-only economy numbers and labels (DESIGN.md sections 2 and 4).
// The server is what charges, pays and scores; these keep the phone's labels in
// step with the server's math. Copied from DESIGN.md; change both places together.

export const DESCENT_COST = 150;
export const WIN_BASE_GILMMER = 20;
export const LOSS_GILMMER = 6;
export const DAILY_GILMMER = 20;

/** The speed-bonus par: 8:00. Finish under it and the bonus climbs toward 10. */
export const PAR_SECONDS = 480;

/** One Lantern Oil burns this much scored time. */
export const OIL_SECONDS = 30;

/** Pity: a rare is forced within this many pulls since the last one. */
export const PITY_PULLS = 15;

/** One duplicate feeds one affinity level, up to this. */
export const MAX_AFFINITY_LEVEL = 4;

/** Baru's shelf: what the shop sells, keyed by the canonical boon_keys. Glimmer only,
 *  never money and never a pull (DESIGN.md sections 2 and 10). The server reads the
 *  same prices from hollow_cards.glimmer_price (migration 0003). */
export const SHOP_ITEMS: { boonKey: string; name: string; price: number }[] = [
  { boonKey: "undo", name: "Echo Thread", price: 30 },
  { boonKey: "extra_time", name: "Lantern Oil", price: 10 },
];

/**
 * What each boon does, as the phone shows it (DESIGN.md section 4).
 * These keys are the database's canonical boon_keys, not the card slugs:
 * echo_thread=undo, lantern_oil=extra_time (migration 0001), skein=unweave (0003).
 */
export const BOON_LINES: Record<string, string> = {
  peek: "Flick: peek at the top of the stock, once per level, each game.",
  forager: "Rill: adds 2 Glimmer per level to every loss.",
  deep_time: "Moss: your scored clock runs 5% slower per level.",
  glintsense: "Glint: win rewards rise 5% per level.",
  wildcard: "Soot: declare a Joker as any card, once per game; twice at L4.",
  unweave: "Skein: unweaves your last move, free, once per level each game.",
  undo: "Echo Thread: rewinds your last move. Spent when used.",
  extra_time: "Lantern Oil: burns 30 seconds off your scored time.",
};

/** Rarity accents on the lantern-lit palette; unknown rarities read as common. */
const RARITY_ACCENTS: Record<string, string> = {
  common: "#a9b3a4",
  uncommon: "#9ecf7f",
  rare: "#c9a2ff",
};

export function rarityColor(rarity: string): string {
  return RARITY_ACCENTS[rarity.toLowerCase()] ?? RARITY_ACCENTS.common!;
}
