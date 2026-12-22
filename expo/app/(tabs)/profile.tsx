import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ScreenTitle } from "@/components/hollow/ScreenTitle";
import { readable } from "@/lib/layout";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";

// Balances come from the player's account; nothing is shown as a number until they are loaded from it.
const balances: { label: string; value: number | null }[] = [
  { label: "Glimmer", value: null },
  { label: "Lanterns", value: null },
];

export default function ProfileScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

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
            </Text>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 15, lineHeight: 20, color: c.mutedForeground }}>
        Your Glimmer and Lanterns appear here once you have an account.
      </Text>
    </ScrollView>
  );
}
