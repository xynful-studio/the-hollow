import { Text } from "react-native";

import { displayFont, useThemeColors } from "@/lib/theme";

export function ScreenTitle({ children }: { children: string }) {
  const c = useThemeColors();
  return (
    <Text
      accessibilityRole="header"
      style={{ fontFamily: displayFont, fontSize: 34, lineHeight: 41, letterSpacing: -0.4, color: c.foreground }}
    >
      {children}
    </Text>
  );
}
