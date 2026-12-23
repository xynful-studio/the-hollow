import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { avatarFor } from "@/lib/account";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** One of the six fixed avatars, drawn as its symbol on a lantern-lit disc. */
export function Avatar({ avatar, size = 56, selected = false }: { avatar: string; size?: number; selected?: boolean }) {
  const c = useThemeColors();
  const { sf, android, label } = avatarFor(avatar);
  return (
    <View
      accessibilityLabel={`${label} avatar`}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: selected ? c.primary : c.secondary,
      }}
    >
      <SymbolView
        {...symbolProps(sf, { android })}
        size={Math.round(size * 0.5)}
        tintColor={selected ? c.primaryForeground : c.primary}
      />
    </View>
  );
}
