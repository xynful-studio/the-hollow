import { describe, it, expect } from "vitest";
import {
  newGame,
  applyMove,
  playJoker,
  undoLast,
  isWin,
  validMoves,
  peekStock,
  seedFromGameId,
  type GameState,
  type Card,
} from "./solitaire";
import { type ActiveBoons } from "./effects";

const NO_BOONS: ActiveBoons = { peeks: 0, lossBonus: 0, clockSpeed: 1, winMultiplier: 1, jokers: 0, undos: 0 };
function card(suit: Card["suit"], rank: number, faceUp = true, joker = false): Card {
  return joker ? { suit, rank, faceUp, joker: true } : { suit, rank, faceUp };
}

function emptyState(overrides: Partial<GameState> = {}): GameState {
  return {
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []],
    boons: NO_BOONS,
    jokersLeft: 0,
    history: [],
    movesCount: 0,
    ...overrides,
  };
}

function totalCards(state: GameState): number {
  return (
    state.stock.length +
    state.waste.length +
    state.foundations.reduce((n, pile) => n + pile.length, 0) +
    state.tableau.reduce((n, pile) => n + pile.length, 0)
  );
}

describe("dealing", () => {
  it("deals the same layout for the same seed", () => {
    const a = newGame(123, NO_BOONS);
    const b = newGame(123, NO_BOONS);
    expect(a.tableau).toEqual(b.tableau);
    expect(a.stock).toEqual(b.stock);
  });

  it("deals a different layout for a different seed", () => {
    const a = newGame(123, NO_BOONS);
    const b = newGame(124, NO_BOONS);
    expect(a.tableau).not.toEqual(b.tableau);
  });

  it("deals 28 tableau cards with only the tops face up, and a 24-card stock", () => {
    const state = newGame(7, NO_BOONS);
    expect(state.tableau.reduce((n, pile) => n + pile.length, 0)).toBe(28);
    expect(state.stock.length).toBe(24);
    expect(state.waste.length).toBe(0);
    for (const pile of state.tableau) {
      expect(pile[pile.length - 1]!.faceUp).toBe(true);
      for (const card of pile.slice(0, -1)) expect(card.faceUp).toBe(false);
    }
    expect(totalCards(state)).toBe(52);
  });

  it("derives a stable uint32 seed from a game id", () => {
    expect(seedFromGameId("abc")).toBe(seedFromGameId("abc"));
    expect(seedFromGameId("abc")).not.toBe(seedFromGameId("abd"));
    const seed = seedFromGameId("0d5a1f6e-0000-4000-8000-gamenice");
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
  });
});

describe("drawing", () => {
  it("moves the stock top to the waste, face up", () => {
    const state = newGame(5, NO_BOONS);
    const top = state.stock[state.stock.length - 1]!;
    const result = applyMove(state, { type: "draw" });
    expect(result.ok).toBe(true);
    const next = (result as { value: GameState }).value;
    expect(next.stock.length).toBe(23);
    expect(next.waste.length).toBe(1);
    expect(next.waste[0]!.faceUp).toBe(true);
    expect(next.waste[0]!.suit).toBe(top.suit);
    expect(next.waste[0]!.rank).toBe(top.rank);
  });

  it("recycles the whole waste back into a face-down stock", () => {
    const state = emptyState({ waste: [card("hearts", 5), card("clubs", 9)] });
    const result = applyMove(state, { type: "draw" });
    expect(result.ok).toBe(true);
    const next = (result as { value: GameState }).value;
    expect(next.waste.length).toBe(0);
    expect(next.stock.length).toBe(2);
    expect(next.stock.every((c) => !c.faceUp)).toBe(true);
  });

  it("refuses to draw from nothing", () => {
    const result = applyMove(emptyState(), { type: "draw" });
    expect(result.ok).toBe(false);
    expect((result as { error: string }).error).toBe("nothing_to_draw");
  });
});

describe("move legality", () => {
  it("stacks alternating colors in descending rank", () => {
    const state = emptyState({
      waste: [card("clubs", 5)],
      tableau: [[card("hearts", 6)], [], [], [], [], [], []],
    });
    const result = applyMove(state, { type: "move", from: "waste", to: { tableau: 0 } });
    expect(result.ok).toBe(true);
    const next = (result as { value: GameState }).value;
    expect(next.tableau[0]).toEqual([card("hearts", 6), card("clubs", 5)]);
    expect(next.waste.length).toBe(0);
  });

  it("refuses same-color stacks", () => {
    const state = emptyState({
      waste: [card("hearts", 5)],
      tableau: [[card("hearts", 6)], [], [], [], [], [], []],
    });
    const result = applyMove(state, { type: "move", from: "waste", to: { tableau: 0 } });
    expect((result as { error: string }).error).toBe("invalid_tableau_move");
  });

  it("refuses rank jumps", () => {
    const state = emptyState({
      waste: [card("clubs", 7)],
      tableau: [[card("hearts", 6)], [], [], [], [], [], []],
    });
    const result = applyMove(state, { type: "move", from: "waste", to: { tableau: 0 } });
    expect((result as { error: string }).error).toBe("invalid_tableau_move");
  });

  it("lets only Kings land on an empty tableau pile", () => {
    const king = emptyState({ waste: [card("diamonds", 13)] });
    const kingResult = applyMove(king, { type: "move", from: "waste", to: { tableau: 3 } });
    expect(kingResult.ok).toBe(true);
    const five = emptyState({ waste: [card("diamonds", 5)] });
    const fiveResult = applyMove(five, { type: "move", from: "waste", to: { tableau: 3 } });
    expect((fiveResult as { error: string }).error).toBe("invalid_tableau_move");
  });

  it("opens foundations with Aces only, then ascends in one suit", () => {
    const open = emptyState({ waste: [card("spades", 1)] });
    const openResult = applyMove(open, { type: "move", from: "waste", to: { foundation: 0 } });
    expect(openResult.ok).toBe(true);
    const notAce = emptyState({ waste: [card("spades", 5)] });
    expect(
      ((applyMove(notAce, { type: "move", from: "waste", to: { foundation: 0 } }) as { error: string }).error),
    ).toBe("invalid_foundation_move");

    const mid = emptyState({
      waste: [card("hearts", 4), card("spades", 4)],
      foundations: [[card("spades", 1), card("spades", 2), card("spades", 3)], [], [], []],
    });
    const up = applyMove(mid, { type: "move", from: "waste", to: { foundation: 0 } });
    expect(up.ok).toBe(true);
    const wrongSuit = applyMove((up as { value: GameState }).value, {
      type: "move",
      from: "waste",
      to: { foundation: 0 },
    });
    expect((wrongSuit as { error: string }).error).toBe("invalid_foundation_move");
  });

  it("moves whole face-up runs and keeps their order", () => {
    const run = [card("spades", 13), card("hearts", 12), card("clubs", 11)];
    const state = emptyState({ tableau: [run, [], [], [], [], [], []] });
    const result = applyMove(state, { type: "move", from: { tableau: 0 }, to: { tableau: 1 }, count: 3 });
    expect(result.ok).toBe(true);
    const next = (result as { value: GameState }).value;
    expect(next.tableau[0]?.length).toBe(0);
    expect(next.tableau[1]).toEqual(run);
  });

  it("refuses a run whose head is not a King on an empty pile", () => {
    const run = [card("hearts", 12), card("clubs", 11)];
    const state = emptyState({ tableau: [run, [], [], [], [], [], []] });
    const result = applyMove(state, { type: "move", from: { tableau: 0 }, to: { tableau: 1 }, count: 2 });
    expect((result as { error: string }).error).toBe("invalid_tableau_move");
  });

  it("refuses a face-up tail that is not a sequence, and counts beyond the face-up cards", () => {
    const pile = [card("diamonds", 9, false), card("spades", 5), card("hearts", 3)];
    const state = emptyState({ tableau: [pile, [], [], [], [], [], []] });
    const tooFar = applyMove(state, { type: "move", from: { tableau: 0 }, to: { tableau: 1 }, count: 3 });
    expect((tooFar as { error: string }).error).toBe("invalid_count");
    const notASequence = applyMove(state, { type: "move", from: { tableau: 0 }, to: { tableau: 1 }, count: 2 });
    expect((notASequence as { error: string }).error).toBe("not_a_run");
  });

  it("refuses counts beyond the face-up cards", () => {
    const pile = [card("hearts", 3, false), card("spades", 2)];
    const state = emptyState({ tableau: [pile, [], [], [], [], [], []] });
    const result = applyMove(state, { type: "move", from: { tableau: 0 }, to: { tableau: 1 }, count: 2 });
    expect((result as { error: string }).error).toBe("invalid_count");
  });

  it("refuses multi-card moves onto foundations", () => {
    const run = [card("spades", 13), card("hearts", 12)];
    const state = emptyState({ tableau: [run, [], [], [], [], [], []] });
    const result = applyMove(state, { type: "move", from: { tableau: 0 }, to: { foundation: 0 }, count: 2 });
    expect((result as { error: string }).error).toBe("foundation_takes_one");
  });

  it("refuses foundation-to-foundation moves but allows foundation-to-tableau", () => {
    const toFoundation = emptyState({ foundations: [[card("spades", 2)], [], [], []] });
    const bad = applyMove(toFoundation, { type: "move", from: { foundation: 0 }, to: { foundation: 1 } });
    expect((bad as { error: string }).error).toBe("no_foundation_to_foundation");

    const toTableau = emptyState({
      foundations: [[card("spades", 2)], [], [], []],
      tableau: [[card("hearts", 3)], [], [], [], [], [], []],
    });
    const good = applyMove(toTableau, { type: "move", from: { foundation: 0 }, to: { tableau: 0 } });
    expect(good.ok).toBe(true);
  });

  it("flips the newly uncovered tableau card face up after a move", () => {
    const state = emptyState({
      tableau: [[card("spades", 8, false), card("hearts", 9)], [card("clubs", 10)], [], [], [], [], []],
    });
    const result = applyMove(state, { type: "move", from: { tableau: 0 }, to: { tableau: 1 } });
    expect(result.ok).toBe(true);
    const next = (result as { value: GameState }).value;
    expect(next.tableau[0]).toEqual([card("spades", 8, true)]);
  });
});

describe("undo (Echo Thread)", () => {
  it("restores the exact prior state after a draw", () => {
    const state = newGame(9, NO_BOONS);
    const drawn = applyMove(state, { type: "draw" }) as { value: GameState };
    const undone = undoLast(drawn.value) as { value: GameState };
    expect(undone.value.stock).toEqual(state.stock);
    expect(undone.value.waste).toEqual(state.waste);
    expect(undone.value.tableau).toEqual(state.tableau);
    expect(undone.value.foundations).toEqual(state.foundations);
    expect(undone.value.history.length).toBe(0);
  });

  it("reverts an auto-flip", () => {
    const original = emptyState({
      tableau: [[card("spades", 8, false), card("hearts", 9)], [card("clubs", 10)], [], [], [], [], []],
    });
    const moved = applyMove(original, { type: "move", from: { tableau: 0 }, to: { tableau: 1 } }) as {
      value: GameState;
    };
    const undone = undoLast(moved.value) as { value: GameState };
    expect(undone.value.tableau).toEqual(original.tableau);
  });

  it("restores jokers spent by a declared Joker", () => {
    const state = emptyState({ boons: { ...NO_BOONS, jokers: 1 }, jokersLeft: 1 });
    const played = playJoker(state, { suit: "hearts", rank: 1 }, { foundation: 0 }) as { value: GameState };
    expect(played.value.jokersLeft).toBe(0);
    const undone = undoLast(played.value) as { value: GameState };
    expect(undone.value.jokersLeft).toBe(1);
    expect(undone.value.foundations[0]!.length).toBe(0);
  });

  it("refuses to undo when nothing has happened", () => {
    const result = undoLast(newGame(2, NO_BOONS));
    expect((result as { error: string }).error).toBe("nothing_to_undo");
  });
});

describe("jokers (Soot)", () => {
  it("declares a Joker as the next foundation card", () => {
    const state = emptyState({
      boons: { ...NO_BOONS, jokers: 2 },
      jokersLeft: 2,
      foundations: [[card("spades", 1), card("spades", 2)], [], [], []],
    });
    const result = playJoker(state, { suit: "spades", rank: 3 }, { foundation: 0 });
    expect(result.ok).toBe(true);
    const next = (result as { value: GameState }).value;
    expect(next.foundations[0]!.length).toBe(3);
    expect(next.foundations[0]![2]!.joker).toBe(true);
    expect(next.jokersLeft).toBe(1);
  });

  it("declares a Joker onto a tableau pile by the normal rules", () => {
    const state = emptyState({
      boons: { ...NO_BOONS, jokers: 1 },
      jokersLeft: 1,
      tableau: [[card("hearts", 6)], [], [], [], [], [], []],
    });
    const okResult = playJoker(state, { suit: "clubs", rank: 5 }, { tableau: 0 });
    expect(okResult.ok).toBe(true);
    const badResult = playJoker(state, { suit: "hearts", rank: 12 }, { tableau: 1 });
    expect((badResult as { error: string }).error).toBe("invalid_tableau_move");
  });

  it("refuses a Joker when none remain", () => {
    const result = playJoker(emptyState(), { suit: "hearts", rank: 1 }, { foundation: 0 });
    expect((result as { error: string }).error).toBe("no_jokers");
  });
});

describe("peek (Flick)", () => {
  it("reveals the next draw without touching the state", () => {
    const state = newGame(3, NO_BOONS);
    const peeked = peekStock(state);
    expect(peeked).not.toBeNull();
    expect(peeked!.faceUp).toBe(true);
    expect(state.stock[state.stock.length - 1]!.faceUp).toBe(false);
    expect(peekStock(emptyState())).toBeNull();
  });
});

describe("winning", () => {
  it("requires all four foundations complete, Jokers included", () => {
    const full = (suit: Card["suit"]) => Array.from({ length: 13 }, (_, i) => card(suit, i + 1, true, true));
    const won = emptyState({
      foundations: [full("hearts"), full("diamonds"), full("clubs"), full("spades")],
    });
    expect(isWin(won)).toBe(true);
    const missing = emptyState({
      foundations: [full("hearts"), full("diamonds"), full("clubs"), full("spades").slice(0, 12)],
    });
    expect(isWin(missing)).toBe(false);
  });
});

describe("validMoves", () => {
  it("offers an Ace every foundation and a recycle draw", () => {
    const state = emptyState({ waste: [card("spades", 1)] });
    const moves = validMoves(state);
    expect(moves.length).toBe(5); // 1 draw + 4 foundations, no tableau
    expect(moves.filter((m) => m.type === "move" && "tableau" in m.to).length).toBe(0);
  });

  it("offers a King all seven empty tableau piles", () => {
    const state = emptyState({ waste: [card("diamonds", 13)] });
    expect(validMoves(state).length).toBe(8); // 1 draw + 7 tableaus
  });

  it("offers nothing when nothing can move", () => {
    expect(validMoves(emptyState()).length).toBe(0);
  });
});

describe("invariants over scripted play", () => {
  it("keeps all 52 cards through any sequence of legal moves and undos", () => {
    for (let seed = 1; seed <= 20; seed++) {
      let state = newGame(seed * 7919, NO_BOONS);
      let rng = seed;
      const nextRandom = () => {
        rng = (Math.imul(rng, 1103515245) + 12345) >>> 0;
        return rng / 4294967296;
      };
      for (let step = 0; step < 40; step++) {
        const moves = validMoves(state).filter((m) => m.type === "move");
        if (moves.length === 0) break;
        const move = moves[Math.floor(nextRandom() * moves.length)]!;
        const result = applyMove(state, move);
        expect(result.ok).toBe(true);
        state = (result as { value: GameState }).value;
        expect(totalCards(state)).toBe(52);
        if (nextRandom() < 0.25) {
          const undone = undoLast(state) as { value: GameState };
          state = undone.value;
          expect(totalCards(state)).toBe(52);
        }
      }
    }
  });
});
