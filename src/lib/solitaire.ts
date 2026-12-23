// The Hollow — Klondike engine (DESIGN.md section 5). Pure rules, no I/O, no timers:
// the phone counts up for display only; the server measures duration and scores it.
// The deal is derived from a seed (seedFromGameId) so the server can always reconstruct it.

import type { ActiveBoons } from "./effects";

export type Suit = "hearts" | "diamonds" | "clubs" | "spades";
export type Color = "red" | "black";

export interface Card {
  suit: Suit;
  /** 1 (Ace) through 13 (King). */
  rank: number;
  faceUp: boolean;
  /** Set when this card is a declared Joker (Soot's boon). */
  joker?: boolean;
}

export type FoundationIndex = 0 | 1 | 2 | 3;
export type TableauIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Destination = { tableau: TableauIndex } | { foundation: FoundationIndex };

export type Move =
  | { type: "draw" }
  | { type: "move"; from: "waste" | Destination; to: Destination; count?: number };

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

interface Snapshot {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  jokersLeft: number;
}

export interface GameState {
  /** Face-down draw pile; the last element is the top. */
  stock: Card[];
  /** Face-up discard; the last element is the top. */
  waste: Card[];
  /** Four foundations, each strictly ascending Ace to King of one suit. */
  foundations: Card[][];
  /** Seven tableau piles, bottom card first; face-down cards sit below the face-up run. */
  tableau: Card[][];
  boons: ActiveBoons;
  /** Jokers still unplayed this game. */
  jokersLeft: number;
  /** One snapshot per completed move, consumed by Echo Thread (undo). */
  history: Snapshot[];
  movesCount: number;
}

// ---------------------------------------------------------------- dealing

export const SUITS: Suit[] = ["hearts", "diamonds", "clubs", "spades"];

export function colorOf(suit: Suit): Color {
  return suit === "hearts" || suit === "diamonds" ? "red" : "black";
}

/** Stable 32-bit seed for a game id, so the server can reconstruct the deal later. */
export function seedFromGameId(gameId: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < gameId.length; i++) {
    hash ^= gameId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deals a fresh game: 7 tableau piles (i + 1 cards, top face up), 24-card stock. */
export function newGame(seed: number, boons: ActiveBoons): GameState {
  const random = mulberry32(seed);
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) deck.push({ suit, rank, faceUp: false });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = swap;
  }
  const tableau: Card[][] = [];
  let dealt = 0;
  for (let i = 0; i < 7; i++) {
    const pile = deck.slice(dealt, dealt + i + 1);
    dealt += i + 1;
    pile[pile.length - 1]!.faceUp = true;
    tableau.push(pile);
  }
  return {
    stock: deck.slice(28),
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    boons,
    jokersLeft: boons.jokers,
    history: [],
    movesCount: 0,
  };
}

// ---------------------------------------------------------------- rules

function canStackOnTableau(card: Card, pile: Card[]): boolean {
  const top = pile[pile.length - 1];
  if (!top) return card.rank === 13; // only Kings land on an empty pile
  return top.faceUp && card.rank === top.rank - 1 && colorOf(card.suit) !== colorOf(top.suit);
}

function canStackOnFoundation(card: Card, pile: Card[]): boolean {
  const top = pile[pile.length - 1];
  if (!top) return card.rank === 1; // only Aces open a foundation
  return card.suit === top.suit && card.rank === top.rank + 1;
}

/** A face-up run in deal order (first element lands lowest). */
function isRun(cards: Card[]): boolean {
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i]!;
    if (!card.faceUp) return false;
    if (i > 0) {
      const below = cards[i - 1]!;
      if (below.rank !== card.rank + 1 || colorOf(below.suit) === colorOf(card.suit)) return false;
    }
  }
  return true;
}

function clonePiles(piles: Card[][]): Card[][] {
  return piles.map((pile) => pile.map((card) => ({ ...card })));
}

function snapshot(state: GameState): Snapshot {
  return {
    stock: state.stock.map((card) => ({ ...card })),
    waste: state.waste.map((card) => ({ ...card })),
    foundations: clonePiles(state.foundations),
    tableau: clonePiles(state.tableau),
    jokersLeft: state.jokersLeft,
  };
}

function stateAfterSnapshot(state: GameState): GameState {
  return {
    stock: state.stock.map((card) => ({ ...card })),
    waste: state.waste.map((card) => ({ ...card })),
    foundations: clonePiles(state.foundations),
    tableau: clonePiles(state.tableau),
    boons: state.boons,
    jokersLeft: state.jokersLeft,
    history: [...state.history, snapshot(state)],
    movesCount: state.movesCount + 1,
  };
}

// ---------------------------------------------------------------- moves

/** Draw one card, or recycle the whole waste back into the stock when it is empty. */
export function applyMove(state: GameState, move: Move): Result<GameState> {
  const next = stateAfterSnapshot(state);

  if (move.type === "draw") {
    if (next.stock.length > 0) {
      const card = next.stock.pop()!;
      card.faceUp = true;
      next.waste.push(card);
      return { ok: true, value: next };
    }
    if (next.waste.length > 0) {
      while (next.waste.length > 0) {
        const card = next.waste.pop()!;
        card.faceUp = false;
        next.stock.push(card);
      }
      return { ok: true, value: next };
    }
    return { ok: false, error: "nothing_to_draw" };
  }

  // ---- resolve the source
  let moving: Card[];
  let fromTableau: TableauIndex | null = null;
  let fromFoundation: FoundationIndex | null = null;
  if (move.from === "waste") {
    const top = next.waste[next.waste.length - 1];
    if (!top) return { ok: false, error: "empty_source" };
    if (move.count !== undefined && move.count !== 1) return { ok: false, error: "invalid_count" };
    moving = [top];
  } else if ("tableau" in move.from) {
    fromTableau = move.from.tableau;
    const pile = next.tableau[fromTableau]!;
    const count = move.count ?? 1;
    const faceUpCount = pile.reduce((n, card) => n + (card.faceUp ? 1 : 0), 0);
    if (pile.length === 0) return { ok: false, error: "empty_source" };
    if (count < 1 || count > faceUpCount) return { ok: false, error: "invalid_count" };
    const run = pile.slice(pile.length - count);
    if (!isRun(run)) return { ok: false, error: "not_a_run" };
    moving = run;
  } else {
    fromFoundation = move.from.foundation;
    const pile = next.foundations[fromFoundation]!;
    const top = pile[pile.length - 1];
    if (!top) return { ok: false, error: "empty_source" };
    if (move.count !== undefined && move.count !== 1) return { ok: false, error: "invalid_count" };
    moving = [top];
  }

  // ---- validate the destination
  if ("foundation" in move.to) {
    if (fromFoundation !== null) return { ok: false, error: "no_foundation_to_foundation" };
    if (moving.length !== 1) return { ok: false, error: "foundation_takes_one" };
    if (!canStackOnFoundation(moving[0]!, next.foundations[move.to.foundation]!)) {
      return { ok: false, error: "invalid_foundation_move" };
    }
  } else {
    if (!canStackOnTableau(moving[0]!, next.tableau[move.to.tableau]!)) {
      return { ok: false, error: "invalid_tableau_move" };
    }
  }

  // ---- commit: remove from source, add to target, flip what the move uncovers
  if (move.from === "waste") {
    next.waste.pop();
  } else if (fromTableau !== null) {
    const pile = next.tableau[fromTableau]!;
    pile.length -= moving.length;
    const exposed = pile[pile.length - 1];
    if (exposed && !exposed.faceUp) exposed.faceUp = true;
  } else {
    next.foundations[fromFoundation!]!.pop();
  }
  const target = "foundation" in move.to ? next.foundations[move.to.foundation]! : next.tableau[move.to.tableau]!;
  for (const card of moving) target.push(card);

  return { ok: true, value: next };
}

/** Soot's boon: declare a Joker as any card and place it by the normal rules. */
export function playJoker(
  state: GameState,
  declared: { suit: Suit; rank: number },
  to: Destination,
): Result<GameState> {
  if (state.jokersLeft <= 0) return { ok: false, error: "no_jokers" };
  const card: Card = { suit: declared.suit, rank: declared.rank, faceUp: true, joker: true };
  const valid =
    "tableau" in to
      ? canStackOnTableau(card, state.tableau[to.tableau]!)
      : canStackOnFoundation(card, state.foundations[to.foundation]!);
  if (!valid) {
    return { ok: false, error: "tableau" in to ? "invalid_tableau_move" : "invalid_foundation_move" };
  }
  const next = stateAfterSnapshot(state);
  next.jokersLeft -= 1;
  const target = "tableau" in to ? next.tableau[to.tableau]! : next.foundations[to.foundation]!;
  target.push({ ...card });
  return { ok: true, value: next };
}

/** Echo Thread's undo: restores the exact state before the last completed move. */
export function undoLast(state: GameState): Result<GameState> {
  const snap = state.history[state.history.length - 1];
  if (!snap) return { ok: false, error: "nothing_to_undo" };
  return {
    ok: true,
    value: {
      stock: snap.stock.map((card) => ({ ...card })),
      waste: snap.waste.map((card) => ({ ...card })),
      foundations: clonePiles(snap.foundations),
      tableau: clonePiles(snap.tableau),
      boons: state.boons,
      jokersLeft: snap.jokersLeft,
      history: state.history.slice(0, -1),
      movesCount: state.movesCount,
    },
  };
}

/** Flick's boon: look at the card the next draw would reveal, without touching the state. */
export function peekStock(state: GameState): Card | null {
  const top = state.stock[state.stock.length - 1];
  return top ? { ...top, faceUp: true } : null;
}

/** Win: all four foundations complete (declared Jokers count). */
export function isWin(state: GameState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

/** Every currently legal move, for hints and tests. */
export function validMoves(state: GameState): Move[] {
  const moves: Move[] = [];
  if (state.stock.length > 0 || state.waste.length > 0) moves.push({ type: "draw" });

  const wasteTop = state.waste[state.waste.length - 1];
  if (wasteTop) {
    for (let t = 0; t < 7; t++) {
      if (canStackOnTableau(wasteTop, state.tableau[t]!)) {
        moves.push({ type: "move", from: "waste", to: { tableau: t as TableauIndex } });
      }
    }
    for (let f = 0; f < 4; f++) {
      if (canStackOnFoundation(wasteTop, state.foundations[f]!)) {
        moves.push({ type: "move", from: "waste", to: { foundation: f as FoundationIndex } });
      }
    }
  }

  for (let t = 0; t < 7; t++) {
    const pile = state.tableau[t]!;
    const faceUpCount = pile.reduce((n, card) => n + (card.faceUp ? 1 : 0), 0);
    for (let count = 1; count <= faceUpCount; count++) {
      const head = pile[pile.length - count]!;
      for (let d = 0; d < 7; d++) {
        if (d !== t && canStackOnTableau(head, state.tableau[d]!)) {
          moves.push({ type: "move", from: { tableau: t as TableauIndex }, to: { tableau: d as TableauIndex }, count });
        }
      }
      if (count === 1) {
        for (let f = 0; f < 4; f++) {
          if (canStackOnFoundation(head, state.foundations[f]!)) {
            moves.push({ type: "move", from: { tableau: t as TableauIndex }, to: { foundation: f as FoundationIndex } });
          }
        }
      }
    }
  }

  for (let f = 0; f < 4; f++) {
    const top = state.foundations[f]![state.foundations[f]!.length - 1];
    if (top) {
      for (let d = 0; d < 7; d++) {
        if (canStackOnTableau(top, state.tableau[d]!)) {
          moves.push({ type: "move", from: { foundation: f as FoundationIndex }, to: { tableau: d as TableauIndex } });
        }
      }
    }
  }

  return moves;
}
