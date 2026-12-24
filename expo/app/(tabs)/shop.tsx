import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ScreenTitle } from "@/components/hollow/ScreenTitle";
import { Button } from "@/components/ui/Button";
import {
  buyItem,
  getProfile,
  listCollection,
  type GetProfileOutput,
  type ListCollectionOutput,
} from "@/lib/api.gen";
import { BOON_LINES, SHOP_ITEMS } from "@/lib/economy";
import { readable } from "@/lib/layout";
import { displayFont, hairline, radius, space, useThemeColors } from "@/lib/theme";

// Baru's shelf. Everything on it is bought with earned Glimmer, never money, and
// never a pull: the shop sells known items, the Descent sells chance. buyItem holds
// the purse server-side (one locked transaction, prices read from the card row);
// the phone only shows what it said.

type ShopItem = (typeof SHOP_ITEMS)[number];

export default function ShopScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [profile, setProfile] = useState<GetProfileOutput | null>(null);
  const [cards, setCards] = useState<ListCollectionOutput["cards"] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashNote = (text: string) => {
    setNote(text);
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    noteTimerRef.current = setTimeout(() => setNote(null), 3200);
  };

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getProfile()
        .then((p) => {
          if (alive) setProfile(p);
        })
        .catch(() => {
          // The rows stay quiet rather than wrong; focus retries.
        });
      listCollection()
        .then(({ cards: fresh }) => {
          if (alive) setCards(fresh);
        })
        .catch(() => {
          // The shelf still shows; the owned counts catch up on the next focus.
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  const buy = async (item: ShopItem) => {
    if (busy) return;
    setBusy(true);
    try {
      const out = await buyItem({ boonKey: item.boonKey });
      flashNote(`${out.name} is yours. You hold ${out.copies}. ${out.glimmer} Glimmer remain.`);
      const [freshProfile, freshCollection] = await Promise.all([getProfile(), listCollection()]);
      setProfile(freshProfile);
      setCards(freshCollection.cards);
    } catch (err) {
      flashNote(err instanceof Error ? err.message : "The shelf would not open.");
    } finally {
      setBusy(false);
    }
  };

  const glimmer = profile?.glimmer ?? null;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[
        readable,
        {
          paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
          paddingHorizontal: space.margin,
          paddingBottom: Platform.OS === "web" ? clearance : space.group,
          gap: space.inset,
        },
      ]}
    >
      <ScreenTitle>Shop</ScreenTitle>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.item }}>
        <Text style={{ fontFamily: displayFont, fontSize: 26, color: c.foreground }}>Baru’s shelf</Text>
        {glimmer !== null ? (
          <Text style={{ fontSize: 15, color: c.mutedForeground, fontVariant: ["tabular-nums"] }}>{glimmer} Glimmer</Text>
        ) : null}
      </View>
      <Text style={{ fontSize: 13, lineHeight: 19, color: c.mutedForeground }}>
        Everything here is bought with earned Glimmer. Nothing on this shelf is sold for money, and nothing on it is a
        pull: the Descent keeps the chance, Baru keeps the shelf.
      </Text>
      <View style={{ gap: space.item }}>
        {SHOP_ITEMS.map((item) => {
          const owned = cards?.find((card) => card.boonKey === item.boonKey)?.copies ?? null;
          const afford = glimmer === null || glimmer >= item.price;
          return (
            <View
              key={item.boonKey}
              style={{
                backgroundColor: c.card,
                borderRadius: radius.card,
                borderWidth: hairline,
                borderColor: c.border,
                padding: space.inset,
                gap: space.inline,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: displayFont, fontSize: 20, color: c.foreground }}>{item.name}</Text>
                <Text style={{ fontSize: 15, color: c.primary, fontVariant: ["tabular-nums"] }}>{item.price} Glimmer</Text>
              </View>
              <Text style={{ fontSize: 13, lineHeight: 18, color: c.mutedForeground }}>
                {BOON_LINES[item.boonKey] ?? "A quiet thing."}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 12, color: c.mutedForeground }}>
                  {owned === null ? "Reading the shelf…" : owned > 0 ? `You hold ${owned}` : "None in hand."}
                </Text>
                <Button variant="tinted" onPress={() => void buy(item)} disabled={busy || !afford}>
                  Buy
                </Button>
              </View>
              {!afford ? (
                <Text style={{ fontSize: 12, color: c.mutedForeground }}>
                  The Glimmer that pays for this shelf is earned at the table.
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      {note ? <Text style={{ fontSize: 13, color: c.primary, textAlign: "center" }}>{note}</Text> : null}
    </ScrollView>
  );
}
