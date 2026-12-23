import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";

import { PortraitScreen } from "@/components/hollow/PortraitScreen";
import { Button } from "@/components/ui/Button";
import { getProfile, startGame, type GetProfileOutput } from "@/lib/api.gen";
import { LOSS_GILMMER, PAR_SECONDS, WIN_BASE_GILMMER } from "@/lib/economy";
import { hairline, space, useThemeColors } from "@/lib/theme";

// Baru's room. The table waits under his portrait; the purse (Glimmer) and the
// lanterns are read from the server, and the deal is created server-side too,
// so every hand has a row behind it before the first card turns.

export default function PlayScreen() {
  const router = useRouter();
  const c = useThemeColors();
  const [profile, setProfile] = useState<GetProfileOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dealing, setDealing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getProfile()
        .then((p) => {
          if (!alive) return;
          setProfile(p);
          setError(null);
        })
        .catch((err) => {
          if (alive) setError(err instanceof Error ? err.message : "The lantern flickers.");
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  const deal = async () => {
    if (dealing) return;
    setDealing(true);
    try {
      const { gameId } = await startGame();
      router.push(`/play/${gameId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The deck would not deal.");
    } finally {
      setDealing(false);
    }
  };

  const nextLantern =
    profile?.secondsToNextLantern != null ? `next in ${Math.ceil(profile.secondsToNextLantern / 60)}m` : null;

  return (
    <PortraitScreen
      portrait={require("../../assets/baru.jpg")}
      portraitLabel="Baru, holding a lantern"
      name="Baru"
      line={"“Ah, there you are. Pull up a stool, the cards have been waiting for you.”"}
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
          {profile ? (
            <Text style={{ fontSize: 24, lineHeight: 28, color: c.foreground }}>{profile.glimmer}</Text>
          ) : (
            <ActivityIndicator color={c.primary} />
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
          <Text style={{ fontSize: 12, color: c.mutedForeground }}>Lanterns</Text>
          {profile ? (
            <Text style={{ fontSize: 24, lineHeight: 28, color: c.foreground }}>{profile.lanterns}</Text>
          ) : (
            <ActivityIndicator color={c.primary} />
          )}
          {nextLantern ? <Text style={{ fontSize: 11, color: c.mutedForeground }}>{nextLantern}</Text> : null}
        </View>
      </View>
      <Button onPress={deal} disabled={dealing}>
        {dealing ? "Dealing…" : "Deal the cards"}
      </Button>
      <Text style={{ fontSize: 13, lineHeight: 19, color: c.mutedForeground, textAlign: "center" }}>
        A win pays {WIN_BASE_GILMMER} Glimmer with a speed bonus against a {PAR_SECONDS / 60}:00 par. A loss still pays{" "}
        {LOSS_GILMMER}.
      </Text>
      {error ? (
        <Text style={{ fontSize: 13, lineHeight: 19, color: c.destructive, textAlign: "center" }}>{error}</Text>
      ) : null}
    </PortraitScreen>
  );
}
