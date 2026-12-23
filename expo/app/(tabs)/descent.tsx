import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";
import { Image } from "expo-image";

import { PortraitScreen } from "@/components/hollow/PortraitScreen";
import { Button } from "@/components/ui/Button";
import { FlipCard } from "@/components/ui/FlipCard";
import { getProfile, openDescent, type GetProfileOutput, type OpenDescentOutput } from "@/lib/api.gen";
import { BOON_LINES, DESCENT_COST, PITY_PULLS, rarityColor } from "@/lib/economy";
import { displayFont, hairline, space, useThemeColors } from "@/lib/theme";

// Lati's tunnel. The Glimmer that pays for a Descent is always earned, and the
// pool is fixed; the only chance down here is which companion climbs back up the
// rope, and the tunnel promises something rare within fifteen pulls since the
// last one. openDescent is the server's word on all of it.

export default function DescentScreen() {
  const c = useThemeColors();
  const [profile, setProfile] = useState<GetProfileOutput | null>(null);
  const [result, setResult] = useState<OpenDescentOutput | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [descending, setDescending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getProfile()
        .then((p) => {
          if (alive) setProfile(p);
        })
        .catch(() => {
          // The balance still shows once a pull answers; the tunnel stays open.
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  const pull = async () => {
    if (descending) return;
    setDescending(true);
    setError(null);
    try {
      const out = await openDescent();
      setResult(out);
      setRevealed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The tunnel refused.");
    } finally {
      setDescending(false);
    }
  };

  const glimmer = result?.glimmer ?? profile?.glimmer ?? null;
  const pityLeft = Math.max(0, PITY_PULLS - (result?.pullsSinceRare ?? profile?.pullsSinceRare ?? 0));
  const canAfford = glimmer === null || glimmer >= DESCENT_COST;

  return (
    <PortraitScreen
      portrait={require("../../assets/lati.jpg")}
      portraitLabel="Lati, at the mouth of his tunnel"
      name="Lati"
      line={"“Down there, the cards pick you. I just hold the rope.”"}
    >
      <View style={{ flexDirection: "row", gap: space.stack }}>
        <View
          style={{
            flex: 1,
            backgroundColor: c.card,
            borderRadius: 16,
            borderWidth: hairline,
            borderColor: c.border,
            padding: space.item,
            gap: space.inline,
          }}
        >
          <Text style={{ fontSize: 12, color: c.mutedForeground }}>Glimmer</Text>
          {glimmer === null ? (
            <ActivityIndicator color={c.primary} />
          ) : (
            <Text style={{ fontSize: 24, lineHeight: 28, color: c.foreground }}>{glimmer}</Text>
          )}
        </View>
        <View
          style={{
            flex: 1,
            backgroundColor: c.card,
            borderRadius: 16,
            borderWidth: hairline,
            borderColor: c.border,
            padding: space.item,
            gap: space.inline,
          }}
        >
          <Text style={{ fontSize: 12, color: c.mutedForeground }}>Rare promised within</Text>
          <Text style={{ fontSize: 24, lineHeight: 28, color: c.foreground }}>{pityLeft}</Text>
          <Text style={{ fontSize: 11, color: c.mutedForeground }}>pulls</Text>
        </View>
      </View>

      {result ? (
        <View style={{ alignItems: "center", gap: space.inset }}>
          <FlipCard
            style={{ width: "100%", maxWidth: 300, aspectRatio: 0.72 }}
            front={<MysteryFace />}
            back={<ResultFace result={result} />}
            frontLabel="A face-down card from the tunnel"
            backLabel={`${result.name}, ${result.rarity}`}
            onFlip={(showingBack) => setRevealed(showingBack)}
          />
          {revealed ? (
            <View style={{ alignItems: "center", gap: space.stack }}>
              <Text style={{ fontFamily: displayFont, fontSize: 24, color: c.foreground }}>{result.name}</Text>
              <Text style={{ fontSize: 14, letterSpacing: 1.5, color: rarityColor(result.rarity) }}>
                {result.rarity.toUpperCase()}
              </Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: c.mutedForeground, textAlign: "center" }}>
                {BOON_LINES[result.boonKey] ?? "A quiet companion."}
              </Text>
            </View>
          ) : (
            <Text style={{ fontSize: 14, color: c.mutedForeground }}>Tap the card to turn it over.</Text>
          )}
        </View>
      ) : (
        <Text style={{ fontSize: 14, lineHeight: 20, color: c.mutedForeground, textAlign: "center" }}>
          A Descent trades {DESCENT_COST} earned Glimmer for one card from the Season’s pool. The Hollow
          promises something rare within {PITY_PULLS} pulls of the last one.
        </Text>
      )}

      <Button onPress={pull} disabled={descending || !canAfford}>
        {descending ? "Descending…" : result ? "Descend again" : `Descend · ${DESCENT_COST} Glimmer`}
      </Button>
      {!canAfford ? (
        <Text style={{ fontSize: 13, color: c.mutedForeground, textAlign: "center" }}>
          The Glimmer that pays for the tunnel is earned: at the table, from the day’s lantern, and from Rill’s ferry.
        </Text>
      ) : null}
      {error ? <Text style={{ fontSize: 13, color: c.destructive, textAlign: "center" }}>{error}</Text> : null}
    </PortraitScreen>
  );
}

function MysteryFace() {
  const c = useThemeColors();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.item }}>
      <Text style={{ fontSize: 44, color: c.mutedForeground }}>✦</Text>
      <Text style={{ fontSize: 13, color: c.mutedForeground }}>The Hollow chooses</Text>
    </View>
  );
}

function ResultFace({ result }: { result: OpenDescentOutput }) {
  const c = useThemeColors();
  const accent = rarityColor(result.rarity);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.item, padding: space.inset }}>
      {result.artUrl ? (
        <Image
          source={{ uri: result.artUrl }}
          contentFit="cover"
          transition={200}
          style={{ width: "70%", aspectRatio: 1, borderRadius: 20, backgroundColor: `${accent}26` }}
        />
      ) : (
        <View
          style={{
            width: 88,
            height: 88,
            borderRadius: 48,
            backgroundColor: `${accent}26`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 40, color: accent }}>{result.kind === "item" ? "◈" : "✦"}</Text>
        </View>
      )}
      <Text style={{ fontFamily: displayFont, fontSize: 22, color: c.foreground, textAlign: "center" }}>
        {result.name}
      </Text>
    </View>
  );
}
