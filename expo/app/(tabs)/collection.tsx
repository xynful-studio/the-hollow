import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { ActivityIndicator, FlatList, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ScreenTitle } from "@/components/hollow/ScreenTitle";
import { Button } from "@/components/ui/Button";
import { levelAffinity, listCollection, type ListCollectionOutput } from "@/lib/api.gen";
import { BOON_LINES, MAX_AFFINITY_LEVEL, rarityColor } from "@/lib/economy";
import { useColumns } from "@/lib/layout";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";

// The den wall. Every companion and item the player owns hangs here, straight from
// the server; duplicates can be burned into affinity (one copy per level, L4 max,
// critters only — the same rules the server enforces).

type Card = ListCollectionOutput["cards"][number];

export default function CollectionScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { columns, width } = useColumns(150);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pendingBurnRef = useRef<{ cardId: string; at: number } | null>(null);
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashNote = (text: string) => {
    setNote(text);
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    noteTimerRef.current = setTimeout(() => setNote(null), 3000);
  };

  const load = useCallback(() => {
    let alive = true;
    listCollection()
      .then(({ cards: fresh }) => {
        if (alive) setCards(fresh);
      })
      .catch(() => {
        // Empty wall rather than a wrong one; focus retries.
      });
    return () => {
      alive = false;
    };
  }, []);

  useFocusEffect(load);

  const burn = async (card: Card) => {
    if (busy) return;
    const now = Date.now();
    const pending =
      pendingBurnRef.current?.cardId === card.cardId && now - (pendingBurnRef.current?.at ?? 0) < 4000;
    if (!pending) {
      pendingBurnRef.current = { cardId: card.cardId, at: now };
      flashNote(`Tap again to burn a copy of ${card.name} into affinity.`);
      return;
    }
    pendingBurnRef.current = null;
    setBusy(true);
    try {
      const { level } = await levelAffinity({ cardId: card.cardId });
      const { cards: fresh } = await listCollection();
      setCards(fresh);
      flashNote(`${card.name} deepens to L${level}.`);
    } catch (err) {
      flashNote(err instanceof Error ? err.message : "The Thread would not take it.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FlatList
      key={columns}
      className="flex-1 bg-background"
      data={cards ?? []}
      keyExtractor={(card) => card.cardId}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
      contentContainerStyle={{
        paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
        paddingHorizontal: space.margin,
        paddingBottom: Platform.OS === "web" ? clearance : space.group,
        gap: space.item,
      }}
      ListHeaderComponent={
        <View style={{ marginBottom: space.stack, gap: space.stack }}>
          <ScreenTitle>Collection</ScreenTitle>
          <Text style={{ fontSize: 13, color: c.mutedForeground }}>
            {cards === null
              ? "Reading the wall…"
              : cards.length === 0
                ? "Cards you pull in the Descent will gather here."
                : `${cards.length} of the Season's cards hang here.`}
          </Text>
          {note ? <Text style={{ fontSize: 13, color: c.primary }}>{note}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        cards === null ? (
          <ActivityIndicator color={c.primary} style={{ marginTop: space.group }} />
        ) : (
          <Text style={{ fontSize: 17, lineHeight: 24, color: c.mutedForeground, marginTop: space.stack }}>
            Cards you own will gather here.
          </Text>
        )
      }
      renderItem={({ item }) => {
        const accent = rarityColor(item.rarity);
        const burnable = item.kind === "critter" && item.copies > 1 && item.level < MAX_AFFINITY_LEVEL;
        return (
          <View style={{ width, gap: space.stack }}>
            <View
              style={{
                width,
                aspectRatio: 5 / 7,
                borderRadius: radius.control,
                backgroundColor: `${accent}1f`,
                borderWidth: hairline,
                borderColor: `${accent}59`,
                overflow: "hidden",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {item.artUrl ? (
                <Image
                  source={{ uri: item.artUrl }}
                  contentFit="cover"
                  transition={200}
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <Text style={{ fontSize: 34, color: accent }}>{item.kind === "item" ? "◈" : "✦"}</Text>
              )}
            </View>
            <View style={{ gap: space.inline }}>
              <Text style={{ fontSize: 15, lineHeight: 20, color: c.foreground }}>{item.name}</Text>
              <Text style={{ fontSize: 11, letterSpacing: 1.5, color: accent }}>
                {item.rarity.toUpperCase()} · ×{item.copies} · L{item.level}
              </Text>
              <Text style={{ fontSize: 12, lineHeight: 17, color: c.mutedForeground }}>
                {BOON_LINES[item.boonKey] ?? "A quiet companion."}
              </Text>
              {burnable ? (
                <Button variant="ghost" onPress={() => void burn(item)} disabled={busy}>
                  {`Burn a copy · L${item.level} → L${item.level + 1}`}
                </Button>
              ) : null}
            </View>
          </View>
        );
      }}
    />
  );
}
