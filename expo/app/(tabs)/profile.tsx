import { useCallback, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ScreenTitle } from "@/components/hollow/ScreenTitle";
import { Button } from "@/components/ui/Button";
import { claimDaily, deleteAccount, getProfile, type GetProfileOutput } from "@/lib/api.gen";
import { DAILY_GILMMER, PITY_PULLS } from "@/lib/economy";
import { readable } from "@/lib/layout";
import { supabase } from "@/integrations/supabase/client";
import { displayFont, hairline, radius, space, useThemeColors } from "@/lib/theme";

// The mantel: who you are in the Hollow, what you hold, the day’s lantern, and the
// doors out. Every number is the server's; the daily claim pays once per day.

export default function ProfileScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const router = useRouter();
  const [profile, setProfile] = useState<GetProfileOutput | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmDeleteRef = useRef<number>(0);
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
      return () => {
        alive = false;
      };
    }, []),
  );

  const claim = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const out = await claimDaily();
      if (out.claimed) {
        flashNote(`+${out.glimmer} Glimmer. The day is lit.`);
      } else {
        flashNote("The lantern is already lit for today.");
      }
      const fresh = await getProfile();
      setProfile(fresh);
    } catch (err) {
      flashNote(err instanceof Error ? err.message : "The lantern would not catch.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await supabase.auth.signOut();
      // The root layout walks a signed-out player to the door on its own.
    } finally {
      setBusy(false);
    }
  };

  const removeAccount = async () => {
    if (busy) return;
    const now = Date.now();
    if (now - confirmDeleteRef.current > 4000) {
      confirmDeleteRef.current = now;
      flashNote("Tap Erase account again to say goodbye to the Hollow for good.");
      return;
    }
    confirmDeleteRef.current = 0;
    setBusy(true);
    try {
      await deleteAccount();
      await supabase.auth.signOut();
    } catch (err) {
      flashNote(err instanceof Error ? err.message : "The Hollow would not let go.");
    } finally {
      setBusy(false);
    }
  };

  const nextLantern =
    profile?.secondsToNextLantern != null ? `next in ${Math.ceil(profile.secondsToNextLantern / 60)}m` : null;
  const pityLeft = Math.max(0, PITY_PULLS - (profile?.pullsSinceRare ?? 0));

  const balances: { label: string; value: string | null; hint?: string }[] = [
    { label: "Glimmer", value: profile ? `${profile.glimmer}` : null },
    { label: "Lanterns", value: profile ? `${profile.lanterns}` : null, hint: nextLantern ?? undefined },
    { label: "Rare promised within", value: profile ? `${pityLeft} pulls` : null },
  ];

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
      <ScreenTitle>Profile</ScreenTitle>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
        {profile?.avatar ? (
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 30,
              backgroundColor: c.secondary,
              borderWidth: hairline,
              borderColor: c.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 24, color: c.foreground }}>{profile.avatar.slice(0, 2)}</Text>
          </View>
        ) : null}
        <Text style={{ fontFamily: displayFont, fontSize: 26, color: c.foreground }}>
          {profile?.displayName ?? "—"}
        </Text>
      </View>
      <View style={{ backgroundColor: c.card, borderRadius: radius.card, paddingHorizontal: space.inset }}>
        {balances.map((balance, index) => (
          <View
            key={balance.label}
            accessible
            accessibilityLabel={`${balance.label}: ${balance.value ?? "not available yet"}`}
            style={{
              minHeight: 56,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderTopWidth: index === 0 ? 0 : hairline,
              borderTopColor: c.border,
            }}
          >
            <Text style={{ fontSize: 17, color: c.foreground }}>{balance.label}</Text>
            <Text style={{ fontSize: 17, color: c.mutedForeground, fontVariant: ["tabular-nums"] }}>
              {balance.value ?? "–"}
              {balance.hint ? ` · ${balance.hint}` : ""}
            </Text>
          </View>
        ))}
      </View>
      <Button onPress={claim} disabled={busy}>
        {busy ? "Lighting…" : `Claim the day’s lantern · +${DAILY_GILMMER} Glimmer`}
      </Button>
      {note ? <Text style={{ fontSize: 13, color: c.primary, textAlign: "center" }}>{note}</Text> : null}
      <Text style={{ fontSize: 13, lineHeight: 19, color: c.mutedForeground }}>
        Wins pay Glimmer against an 8:00 par; the day’s lantern adds {DAILY_GILMMER}; Rill ferries {6} home from
        every loss. Nothing here can be bought for money — only earned.
      </Text>
      <View style={{ marginTop: space.group, gap: space.stack }}>
        <Button variant="ghost" onPress={signOut} disabled={busy}>
          Sign out
        </Button>
        <Button variant="ghost" onPress={removeAccount} disabled={busy}>
          Erase account
        </Button>
      </View>
    </ScrollView>
  );
}
