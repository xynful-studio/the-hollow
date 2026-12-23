import { Image, type ImageSource } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { Platform, ScrollView, Text, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { readable } from "@/lib/layout";
import { displayFont, space, useThemeColors } from "@/lib/theme";

interface PortraitScreenProps {
  portrait: ImageSource;
  /** What VoiceOver reads for the portrait. */
  portraitLabel: string;
  name: string;
  line?: string;
  /** What the room offers, beneath its keeper's line. */
  children?: ReactNode;
}

/** A room in the tree: its keeper's portrait runs to the screen's edges and fades into the ground like lantern light. */
export function PortraitScreen({ portrait, portraitLabel, name, line, children }: PortraitScreenProps) {
  const c = useThemeColors();
  const clearance = useTabBarClearance();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? clearance : space.group }}
    >
      <View style={{ width: "100%", aspectRatio: children ? 1 : 4 / 5, maxHeight: children ? 420 : 620 }}>
        <Image
          source={portrait}
          contentFit="cover"
          contentPosition="top"
          transition={200}
          priority="high"
          accessibilityLabel={portraitLabel}
          style={{ width: "100%", height: "100%" }}
        />
        <LinearGradient
          colors={[`${c.background}00`, c.background]}
          pointerEvents="none"
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "38%" }}
        />
      </View>
      <View style={[readable, { paddingHorizontal: space.margin, marginTop: -space.group, gap: space.stack }]}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: displayFont, fontSize: 34, lineHeight: 41, letterSpacing: -0.4, color: c.foreground }}
        >
          {name}
        </Text>
        {line ? <Text style={{ fontSize: 17, lineHeight: 24, color: c.mutedForeground }}>{line}</Text> : null}
      </View>
      {children ? (
        <View style={[readable, { paddingHorizontal: space.margin, marginTop: space.group, gap: space.inset }]}>{children}</View>
      ) : null}
    </ScrollView>
  );
}
