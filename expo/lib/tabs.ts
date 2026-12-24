import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { palette } from "./theme";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

/** The one list both tab layouts map over. */
export const tabs: AppTab[] = [
  { name: "index", title: "Play", sf: { default: "suit.spade", selected: "suit.spade.fill" }, md: "playing_cards", web: "playing_cards" },
  {
    name: "descent",
    title: "Descent",
    sf: { default: "arrow.down.circle", selected: "arrow.down.circle.fill" },
    md: "arrow_circle_down",
    web: "arrow_circle_down",
  },
  {
    name: "shop",
    title: "Shop",
    sf: { default: "bag", selected: "bag.fill" },
    md: "shopping_bag",
    web: "shopping_bag",
  },
  {
    name: "collection",
    title: "Collection",
    sf: { default: "square.grid.2x2", selected: "square.grid.2x2.fill" },
    md: "grid_view",
    web: "grid_view",
  },
  { name: "profile", title: "Profile", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

export const accent = palette.dark.primary;
// Lantern amber mixed into the ground, for Android's selected-tab pill.
export const accentTint = "#4a4226";
