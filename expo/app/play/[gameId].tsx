import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { finishGame, listCollection, useItem } from "@/lib/api.gen";
import { OIL_SECONDS, PAR_SECONDS } from "@/lib/economy";
import { computeBoons, type OwnedCard } from "@/lib/effects";
import {
  applyMove,
  isWin,
  newGame,
  peekStock,
  seedFromGameId,
  undoLast,
  validMoves,
  type Card,
  type Destination,
  type FoundationIndex,
  type GameState,
  type Move,
  type Suit,
  type TableauIndex,
} from "@/lib/solitaire";
import { displayFont, hairline, space, useThemeColors } from "@/lib/theme";

// The table. Baru deals seven piles and steps back. A single tap sends a card with
// only one good home straight there (a foundation first, then a lone tableau spot);
// a card with choices waits to be picked up, then tapped where it goes, and a quick
// second tap still tries the foundations. When the stock is spent and every card is
// face up, the Hollow carries the rest home on its own; when nothing legal remains
// at all, the banner says so. The phone keeps the board; the server keeps the clock
// and the purse: startGame created this hand's row before the screen opened, and
// finishGame measures duration server-side, so the count-up here is display only.
//
// Item spends send the owned copy's cardId (a UUID, per the useItem contract), never
// the boon key; Flick's peeks are a passive level-per-game boon, so the phone tracks
// those itself. Skein's free undos work the same way: one rewind per level, each
// game, tracked by the phone and spent before any Echo Thread copy.

const RANK_LABEL = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUIT_GLYPH: Record<Suit, string> = { hearts: "♥", diamonds: "♦", clubs: "♣", spades: "♠" };

/** What a tap has picked up: the waste top, a face-up tableau card (with its run), or a foundation top. */
type Selection =
  | { from: "waste" }
  | { from: "tableau"; pile: TableauIndex; cardIndex: number }
  | { from: "foundation"; pile: FoundationIndex };

interface Finished {
  won: boolean;
  glimmerAwarded: number;
  flagged: boolean;
  /** True when the hand ended on the table but the purse could not be reached. */
  failed: boolean;
}

export default function TableScreen() {
  const params = useLocalSearchParams<{ gameId: string }>();
  const gameId = Array.isArray(params.gameId) ? params.gameId[0] : params.gameId;
  const router = useRouter();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [game, setGame] = useState<GameState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [oilsUsed, setOilsUsed] = useState(0);
  const [peeksUsed, setPeeksUsed] = useState(0);
  const [freeUndosLeft, setFreeUndosLeft] = useState(0);
  const [peekCard, setPeekCard] = useState<Card | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<Finished | null>(null);
  const [foldConfirm, setFoldConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The owned item copies' card ids, captured at deal time from the collection. */
  const [echoCardId, setEchoCardId] = useState<string | null>(null);
  const [oilCardId, setOilCardId] = useState<string | null>(null);
  const finishedRef = useRef(false);
  const lastTapRef = useRef<{ key: string; at: number } | null>(null);
  /** Guards the auto-finish cascade against re-entry while cards are still walking. */
  const autoRef = useRef(false);
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The deal: the server's game id is the seed, so this table and the server's
  // records always agree on which cards landed where. The collection ride also
  // captures the item copies' ids for Undo and Oil, and Skein's free-undo budget.
  useEffect(() => {
    if (!gameId) {
      setLoadError("No game in hand. Go back and let Baru deal.");
      return;
    }
    let alive = true;
    (async () => {
      try {
        const { cards } = await listCollection();
        if (!alive) return;
        const owned: OwnedCard[] = cards.map((card) => ({ boonKey: card.boonKey, level: card.level }));
        // The database's canonical boon keys for the two items are "undo" (Echo Thread)
        // and "extra_time" (Lantern Oil), per migration 0001; the card slugs differ.
        setEchoCardId(cards.find((card) => card.boonKey === "undo")?.cardId ?? null);
        setOilCardId(cards.find((card) => card.boonKey === "extra_time")?.cardId ?? null);
        const boons = computeBoons(owned);
        setFreeUndosLeft(boons.undos);
        setGame(newGame(seedFromGameId(gameId), boons));
      } catch (err) {
        if (alive) setLoadError(err instanceof Error ? err.message : "The deck would not deal.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [gameId]);

  const playing = game !== null && result === null;

  // Count-up clock, display only; the server scores its own measurement. It counts
  // real time from this screen's start rather than interval ticks, so a backgrounded
  // app cannot quietly widen the gap between what the clock shows and what the server
  // charges: the phone's clock and the Hollow's now agree again when you come back.
  const startedAtRef = useRef(Date.now());
  useEffect(() => {
    if (!playing) return;
    const id: ReturnType<typeof setInterval> = setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)),
      500,
    );
    return () => clearInterval(id);
  }, [playing]);

  const flashNote = (text: string) => {
    setNote(text);
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    noteTimerRef.current = setTimeout(() => setNote(null), 2600);
  };

  const finish = async (won: boolean) => {
    if (finishedRef.current || !gameId) return;
    finishedRef.current = true;
    try {
      const out = await finishGame({ gameId, won });
      setResult({ won, glimmerAwarded: out.glimmerAwarded, flagged: out.flagged, failed: false });
    } catch {
      setResult({ won, glimmerAwarded: 0, flagged: false, failed: true });
    }
  };

  /** Applies a move; quiet when a probe is only testing destinations. */
  const commit = (move: Move, quiet = false): boolean => {
    if (!game) return false;
    const outcome = applyMove(game, move);
    if (!outcome.ok) {
      if (!quiet && move.type === "move") flashNote("That card does not go there.");
      return false;
    }
    setGame(outcome.value);
    setSelection(null);
    setPeekCard(null);
    if (isWin(outcome.value)) void finish(true);
    return true;
  };

  /** Tries the held card's move; true when it landed, false when it would not go. */
  const tryMoveTo = (to: Destination): boolean => {
    if (!game || !selection) return false;
    if (selection.from === "waste") {
      return commit({ type: "move", from: "waste", to, count: 1 });
    } else if (selection.from === "tableau") {
      // A foundation only ever takes one card: the top of the held run.
      const count = "foundation" in to ? 1 : game.tableau[selection.pile]!.length - selection.cardIndex;
      return commit({ type: "move", from: { tableau: selection.pile }, to, count });
    } else {
      return commit({ type: "move", from: { foundation: selection.pile }, to, count: 1 });
    }
  };

  /** A second tap sends a single card home to a foundation, when one will take it. */
  const autoToFoundation = (source: { from: "waste" } | { from: "tableau"; pile: TableauIndex }) => {
    for (let f = 0; f < 4; f++) {
      const to: Destination = { foundation: f as FoundationIndex };
      const move: Move =
        source.from === "waste"
          ? { type: "move", from: "waste", to, count: 1 }
          : { type: "move", from: { tableau: source.pile }, to, count: 1 };
      if (commit(move, true)) return;
    }
    flashNote("No foundation will take it yet.");
  };

  /** Single-tap transfer: a card with exactly one good home goes there on its own.
   *  Foundations always win (sending a card home is nearly always right); a lone
   *  tableau spot is unambiguous too. A card with two or more spots stays put and
   *  waits for a deliberate tap-then-tap, so the smart tap never steals a choice. */
  const smartTransfer = (source: { from: "waste" } | { from: "tableau"; pile: TableauIndex; cardIndex: number }): boolean => {
    if (!game) return false;
    const count = source.from === "waste" ? 1 : game.tableau[source.pile]!.length - source.cardIndex;
    // A foundation takes one card: the waste top, or a run's very top card.
    if (count === 1) {
      for (let f = 0; f < 4; f++) {
        const to: Destination = { foundation: f as FoundationIndex };
        const move: Move =
          source.from === "waste"
            ? { type: "move", from: "waste", to, count: 1 }
            : { type: "move", from: { tableau: source.pile }, to, count: 1 };
        if (commit(move, true)) return true;
      }
    }
    // Probe the tableau spots for the whole held run; exactly one means no guesswork.
    const spots: Destination[] = [];
    for (let t = 0; t < 7; t++) {
      if (source.from === "tableau" && t === source.pile) continue;
      const to: Destination = { tableau: t as TableauIndex };
      const move: Move =
        source.from === "waste"
          ? { type: "move", from: "waste", to, count: 1 }
          : { type: "move", from: { tableau: source.pile }, to, count };
      if (applyMove(game, move).ok) spots.push(to);
    }
    if (spots.length === 1) {
      const to = spots[0]!;
      const move: Move =
        source.from === "waste"
          ? { type: "move", from: "waste", to, count: 1 }
          : { type: "move", from: { tableau: source.pile }, to, count };
      return commit(move, true);
    }
    return false;
  };

  /** Auto-finish: once the stock is spent and every card is face up, the remaining
   *  runs are always completable; the Hollow walks them home one card at a time. */
  const runAutoFinish = (from: GameState) => {
    if (autoRef.current) return;
    autoRef.current = true;
    setSelection(null);
    setBusy(true);
    flashNote("The Hollow carries them home.");
    const sendNext = (state: GameState) => {
      for (let t = 0; t < 7; t++) {
        if (state.tableau[t]!.length === 0) continue;
        for (let f = 0; f < 4; f++) {
          const outcome = applyMove(state, {
            type: "move",
            from: { tableau: t as TableauIndex },
            to: { foundation: f as FoundationIndex },
            count: 1,
          });
          if (outcome.ok) {
            setGame(outcome.value);
            if (isWin(outcome.value)) {
              autoRef.current = false;
              setBusy(false);
              void finish(true);
              return;
            }
            setTimeout(() => sendNext(outcome.value), 150);
            return;
          }
        }
      }
      // Nothing more will go home; the banner takes it from here.
      autoRef.current = false;
      setBusy(false);
    };
    sendNext(from);
  };

  // The trigger watches the board: stock spent, waste spent, every card face up.
  useEffect(() => {
    if (!playing || !game || autoRef.current) return;
    const swept =
      game.stock.length === 0 &&
      game.waste.length === 0 &&
      !isWin(game) &&
      game.tableau.every((pile) => pile.every((card) => card.faceUp));
    if (swept) runAutoFinish(game);
  }, [game, playing]);

  const onStockTap = () => {
    if (!commit({ type: "draw" }, true)) flashNote("The stock and waste are both spent.");
  };

  const onWasteTap = () => {
    if (!game || game.waste.length === 0) return;
    // A second tap sends the waste top home to a foundation, like the stacks do.
    const now = Date.now();
    const again = lastTapRef.current?.key === "waste" && now - lastTapRef.current.at < 300;
    lastTapRef.current = { key: "waste", at: now };
    if (again) {
      lastTapRef.current = null;
      autoToFoundation({ from: "waste" });
      return;
    }
    // A single tap sends the waste top home when its home is unambiguous.
    if (smartTransfer({ from: "waste" })) return;
    setSelection((prev) => (prev && prev.from === "waste" ? null : { from: "waste" }));
  };

  const onTableauCardTap = (pile: TableauIndex, cardIndex: number) => {
    if (!game) return;
    const card = game.tableau[pile]?.[cardIndex];
    if (!card || !card.faceUp) return; // buried cards stay buried

    const key = `t:${pile}:${cardIndex}`;
    const now = Date.now();
    const again = lastTapRef.current?.key === key && now - lastTapRef.current.at < 300;
    lastTapRef.current = { key, at: now };

    if (again) {
      lastTapRef.current = null;
      const heldHere = selection?.from === "tableau" && selection.pile === pile && selection.cardIndex === cardIndex;
      if (heldHere) {
        autoToFoundation({ from: "tableau", pile });
      } else if (selection) {
        // A quick second tap means "move the held card here"; if it will not go,
        // the tap picks this card up instead of leaving the old one welded shut.
        if (!tryMoveTo({ tableau: pile })) setSelection({ from: "tableau", pile, cardIndex });
      } else {
        autoToFoundation({ from: "tableau", pile });
      }
      return;
    }

    if (selection) {
      if (selection.from === "tableau" && selection.pile === pile) {
        if (selection.cardIndex === cardIndex) {
          // Tapping the held card again puts it back down.
          setSelection(null);
          return;
        }
        // Re-anchor deeper into the run without dropping the card.
        setSelection({ from: "tableau", pile, cardIndex });
        return;
      }
      // A move that will not land hands the tap over to the tapped card.
      if (!tryMoveTo({ tableau: pile })) setSelection({ from: "tableau", pile, cardIndex });
      return;
    }
    // A single tap sends a card with one good home there on its own; the rest wait.
    if (!smartTransfer({ from: "tableau", pile, cardIndex })) setSelection({ from: "tableau", pile, cardIndex });
  };

  /** Tapping the bare ground of a column drops a held King there. */
  const onEmptyTableauTap = (pile: TableauIndex) => {
    if (selection) tryMoveTo({ tableau: pile });
  };

  const onFoundationTap = (pile: FoundationIndex) => {
    if (!game) return;
    if (selection) {
      if (selection.from === "foundation" && selection.pile === pile) {
        // Tapping the held foundation card again puts it back down.
        setSelection(null);
        return;
      }
      tryMoveTo({ foundation: pile });
      return;
    }
    if ((game.foundations[pile]?.length ?? 0) > 0) setSelection({ from: "foundation", pile });
  };

  // Skein unweaves free: one rewind per level, each game, tracked by the phone. Only
  // when her thread runs out does an Echo Thread copy get spent server-side.
  const onUndo = async () => {
    if (!game || busy) return;
    if (freeUndosLeft > 0) {
      const undone = undoLast(game);
      if (undone.ok) {
        setFreeUndosLeft((n) => n - 1);
        setGame(undone.value);
        setSelection(null);
        flashNote(
          freeUndosLeft - 1 > 0
            ? `Skein unweaves it · ${freeUndosLeft - 1} free left this game.`
            : "Skein unweaves it. Her thread is spent for this game.",
        );
      } else {
        flashNote("Nothing to rewind.");
      }
      return;
    }
    if (!echoCardId) {
      flashNote("No Echo Thread to spend.");
      return;
    }
    setBusy(true);
    try {
      await useItem({ gameId: gameId ?? "", cardId: echoCardId });
      const undone = undoLast(game);
      if (undone.ok) {
        setGame(undone.value);
        setSelection(null);
        flashNote("The Thread rewinds one move.");
      } else {
        flashNote("Nothing to rewind.");
      }
    } catch {
      flashNote("No Echo Thread to spend.");
    } finally {
      setBusy(false);
    }
  };

  // Flick's peeks are passive (one per level, per game), so the phone tracks them.
  const onPeek = () => {
    if (!game) return;
    const top = peekStock(game);
    if (!top) {
      flashNote("The stock is empty.");
      return;
    }
    setPeeksUsed((n) => n + 1);
    setPeekCard(top);
    flashNote(`Flick holds up the ${RANK_LABEL[top.rank]}${SUIT_GLYPH[top.suit]}.`);
  };

  // Lantern Oil burns real scored time: the server adds it to the game's oil_seconds.
  const onOil = async () => {
    if (busy) return;
    if (!oilCardId) {
      flashNote("No Lantern Oil to burn.");
      return;
    }
    setBusy(true);
    try {
      await useItem({ gameId: gameId ?? "", cardId: oilCardId });
      setOilsUsed((n) => n + 1);
      flashNote(`The Oil burns ${OIL_SECONDS} seconds of scored time.`);
    } catch {
      flashNote("No Lantern Oil to burn.");
    } finally {
      setBusy(false);
    }
  };

  const gap = 4;
  const cardW = Math.floor((Math.min(width, 520) - space.margin * 2 - gap * 6) / 7);
  const cardH = Math.round(cardW * 1.42);
  const downOff = Math.round(cardH * 0.16);
  const upOff = Math.round(cardH * 0.3);
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const columnHeight = (pile: Card[]) => {
    let h = cardH;
    for (let i = 1; i < pile.length; i++) h += pile[i - 1]!.faceUp ? upOff : downOff;
    return h;
  };
  const cardTop = (pile: Card[], index: number) => {
    let top = 0;
    for (let i = 1; i <= index; i++) top += pile[i - 1]!.faceUp ? upOff : downOff;
    return top;
  };

  if (loadError) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: c.background,
          alignItems: "center",
          justifyContent: "center",
          padding: space.group,
          gap: space.item,
        }}
      >
        <Text style={{ fontFamily: displayFont, fontSize: 22, color: c.foreground, textAlign: "center" }}>
          The deck would not deal
        </Text>
        <Text style={{ fontSize: 14, lineHeight: 20, color: c.mutedForeground, textAlign: "center" }}>{loadError}</Text>
        <Button variant="tinted" onPress={() => router.back()}>
          Back to the den
        </Button>
      </View>
    );
  }

  if (!game) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, alignItems: "center", justifyContent: "center", gap: space.item }}>
        <ActivityIndicator color={c.primary} />
        <Text style={{ fontSize: 14, color: c.mutedForeground }}>Baru shuffles, unhurried.</Text>
      </View>
    );
  }

  const stockTop = game.stock[game.stock.length - 1];
  const wasteTop = game.waste[game.waste.length - 1];
  const scoredSeconds = Math.max(0, elapsed - OIL_SECONDS * oilsUsed);
  const peeksLeft = game.boons.peeks - peeksUsed;
  // A draw counts as a move, so this is only true when nothing legal remains at all.
  const stuck = result === null && validMoves(game).length === 0;

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + space.inline }}>
      {/* The clock: count-up, par underneath. The server's word is final. */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.margin, paddingVertical: space.item, gap: space.item }}>
        <Button variant="tinted" onPress={() => setFoldConfirm(true)} disabled={busy}>
          Fold
        </Button>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ fontFamily: displayFont, fontSize: 24, color: c.foreground }}>{clock(scoredSeconds)}</Text>
          <Text style={{ fontSize: 11, color: c.mutedForeground }}>
            {game.boons.clockSpeed < 1 ? "Moss slows the clock · " : ""}par {clock(PAR_SECONDS)}
            {game.boons.jokers > 0 ? ` · jokers ${game.jokersLeft}` : ""}
          </Text>
        </View>
        <View style={{ minWidth: 64 }} />
      </View>

      {/* The dead-end banner: no draw left, nothing will stack, nothing will go home. */}
      {stuck ? (
        <Text style={{ fontSize: 13, color: c.primary, textAlign: "center", paddingBottom: space.item }}>
          No moves remain. Fold, or rewind with the Thread.
        </Text>
      ) : null}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.group, paddingBottom: space.group }}>
        {/* Stock, waste, Flick's peek slot, then the four foundations.
            The waste and foundation cards carry their own press handlers: a Pressable
            nested inside another Pressable swallows taps on web (and the child always
            wins the responder on native), so the handler must live on the card itself. */}
        <View style={{ flexDirection: "row", gap }}>
          <Pressable onPress={onStockTap} accessibilityLabel="Draw a card">
            {stockTop ? (
              <CardBack w={cardW} h={cardH} />
            ) : game.waste.length > 0 ? (
              <RecycleSlot w={cardW} h={cardH} />
            ) : (
              <EmptySlot w={cardW} h={cardH} />
            )}
          </Pressable>
          {wasteTop ? (
            <CardFace
              card={wasteTop}
              w={cardW}
              h={cardH}
              selected={selection?.from === "waste"}
              onPress={onWasteTap}
            />
          ) : (
            <EmptySlot w={cardW} h={cardH} />
          )}
          <View style={{ width: cardW, height: cardH }}>
            {peekCard ? (
              <View style={{ opacity: 0.6 }}>
                <CardFace card={peekCard} w={cardW} h={cardH} />
              </View>
            ) : null}
          </View>
          {game.foundations.map((pile, f) => {
            const top = pile[pile.length - 1];
            const selected = selection?.from === "foundation" && selection.pile === f;
            if (top) {
              return (
                <CardFace
                  key={f}
                  card={top}
                  w={cardW}
                  h={cardH}
                  selected={selected}
                  onPress={() => onFoundationTap(f as FoundationIndex)}
                />
              );
            }
            return (
              <Pressable
                key={f}
                onPress={() => onFoundationTap(f as FoundationIndex)}
                accessibilityLabel={`Foundation ${f + 1}`}
              >
                <EmptySlot w={cardW} h={cardH} label="A" />
              </Pressable>
            );
          })}
        </View>

        {/* Seven piles; buried cards sleep under their runs. */}
        <View style={{ flexDirection: "row", gap, alignItems: "flex-start" }}>
          {game.tableau.map((pile, t) => (
            <Pressable
              key={t}
              onPress={() => onEmptyTableauTap(t as TableauIndex)}
              style={{ width: cardW, height: Math.max(cardH, columnHeight(pile)) }}
            >
              {pile.map((card, i) => {
                const selected = selection?.from === "tableau" && selection.pile === t && selection.cardIndex === i;
                return (
                  <View key={i} style={{ position: "absolute", top: cardTop(pile, i) }}>
                    {card.faceUp ? (
                      <CardFace
                        card={card}
                        w={cardW}
                        h={cardH}
                        selected={selected}
                        onPress={() => onTableauCardTap(t as TableauIndex, i)}
                      />
                    ) : (
                      <CardBack w={cardW} h={cardH} />
                    )}
                  </View>
                );
              })}
              {pile.length === 0 ? <EmptySlot w={cardW} h={cardH} label="K" /> : null}
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* The companions' help, and the table's small talk. */}
      <View
        style={{
          paddingHorizontal: space.margin,
          paddingTop: space.stack,
          paddingBottom: insets.bottom + space.item,
          gap: space.stack,
        }}
      >
        <Text style={{ minHeight: 18, fontSize: 13, color: c.primary, textAlign: "center" }}>{note ?? ""}</Text>
        <View style={{ flexDirection: "row", gap: space.stack }}>
          <Button className="flex-1" variant="tinted" onPress={onUndo} disabled={busy || game.history.length === 0}>
            {freeUndosLeft > 0 ? `Undo · Skein ×${freeUndosLeft}` : "Undo · Thread"}
          </Button>
          {peeksLeft > 0 ? (
            <Button className="flex-1" variant="tinted" onPress={onPeek}>
              Peek · Flick
            </Button>
          ) : null}
          <Button className="flex-1" variant="tinted" onPress={onOil} disabled={busy}>
            Oil · Lantern
          </Button>
        </View>
      </View>

      <Modal visible={foldConfirm} transparent animationType="fade" onRequestClose={() => setFoldConfirm(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", padding: space.group }}>
          <View
            style={{
              backgroundColor: c.card,
              borderRadius: 20,
              borderWidth: hairline,
              borderColor: c.border,
              padding: space.group,
              gap: space.item,
              width: "100%",
              maxWidth: 340,
            }}
          >
            <Text style={{ fontFamily: displayFont, fontSize: 24, color: c.foreground, textAlign: "center" }}>
              Fold this hand?
            </Text>
            <Text style={{ fontSize: 14, lineHeight: 20, color: c.mutedForeground, textAlign: "center" }}>
              Rill ferries the cards home either way; a loss still pays what it pays.
            </Text>
            <View style={{ flexDirection: "row", gap: space.stack }}>
              <Button className="flex-1" variant="tinted" onPress={() => setFoldConfirm(false)}>
                Keep playing
              </Button>
              <Button
                className="flex-1"
                onPress={() => {
                  setFoldConfirm(false);
                  void finish(false);
                }}
              >
                Fold
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={result !== null} transparent animationType="fade" onRequestClose={() => router.back()}>
        {result ? (
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", padding: space.group }}>
            <View
              style={{
                backgroundColor: c.card,
                borderRadius: 20,
                borderWidth: hairline,
                borderColor: c.border,
                padding: space.group,
                gap: space.item,
                width: "100%",
                maxWidth: 340,
              }}
            >
              <Text style={{ fontFamily: displayFont, fontSize: 26, color: c.foreground, textAlign: "center" }}>
                {result.won ? "The lantern flares" : "The cards settle"}
              </Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: c.mutedForeground, textAlign: "center" }}>
                {result.failed
                  ? "The Hollow could not be reached to pay out. The hand still counts as played."
                  : result.won
                    ? "Baru pours something warm. The Hollow leans close."
                    : result.flagged
                      ? "Rill squints at the hurry. Nothing is paid tonight."
                      : "Rill ferries the cards home."}
              </Text>
              {!result.failed ? (
                <Text style={{ fontSize: 20, color: c.primary, textAlign: "center" }}>+{result.glimmerAwarded} Glimmer</Text>
              ) : null}
              <Button onPress={() => router.back()}>Back to the den</Button>
            </View>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

function CardFace({
  card,
  w,
  h,
  selected,
  onPress,
}: {
  card: Card;
  w: number;
  h: number;
  selected?: boolean;
  onPress?: () => void;
}) {
  const c = useThemeColors();
  const red = card.suit === "hearts" || card.suit === "diamonds";
  const ink = card.joker ? "#8a6205" : red ? "#a8231d" : "#23291f";
  const glyph = SUIT_GLYPH[card.suit];
  const radius = Math.round(w * 0.12);
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={card.joker ? "A declared Joker" : `${RANK_LABEL[card.rank]} of ${card.suit}`}
      style={{
        width: w,
        height: h,
        borderRadius: radius,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? c.primary : "#c9bda2",
        backgroundColor: card.joker ? "#f5e3bd" : "#f0e7d4",
        padding: Math.max(3, Math.round(w * 0.07)),
        justifyContent: "space-between",
      }}
    >
      <View>
        <Text style={{ color: ink, fontSize: Math.max(10, Math.round(w * 0.3)), fontWeight: "600" }}>
          {RANK_LABEL[card.rank]}
        </Text>
        <Text style={{ color: ink, fontSize: Math.max(10, Math.round(w * 0.26)), lineHeight: Math.round(w * 0.26) }}>
          {card.joker ? "✦" : glyph}
        </Text>
      </View>
      <Text style={{ color: ink, fontSize: Math.max(16, Math.round(w * 0.5)), lineHeight: Math.round(w * 0.55), textAlign: "center" }}>
        {card.joker ? "✦" : glyph}
      </Text>
    </Pressable>
  );
}

function CardBack({ w, h }: { w: number; h: number }) {
  const c = useThemeColors();
  return (
    <View
      style={{
        width: w,
        height: h,
        borderRadius: Math.round(w * 0.12),
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.secondary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: c.mutedForeground, fontSize: Math.round(w * 0.4) }}>✦</Text>
    </View>
  );
}

function EmptySlot({ w, h, label }: { w: number; h: number; label?: string }) {
  const c = useThemeColors();
  return (
    <View
      style={{
        width: w,
        height: h,
        borderRadius: Math.round(w * 0.12),
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: c.border,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {label ? <Text style={{ color: c.mutedForeground, fontSize: Math.round(w * 0.35) }}>{label}</Text> : null}
    </View>
  );
}

function RecycleSlot({ w, h }: { w: number; h: number }) {
  const c = useThemeColors();
  return (
    <View
      style={{
        width: w,
        height: h,
        borderRadius: Math.round(w * 0.12),
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: c.primary,
        backgroundColor: c.card,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: c.primary, fontSize: Math.round(w * 0.34) }}>↺</Text>
    </View>
  );
}
