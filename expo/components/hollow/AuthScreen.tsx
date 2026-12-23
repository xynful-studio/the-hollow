import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { displayFont, space, useThemeColors } from "@/lib/theme";

/** The frame the sign-in and sign-up forms share: a title, one line, then the form. */
export function AuthScreen({ title, line, children }: { title: string; line: string; children: ReactNode }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        {...keyboardScrollProps}
        contentContainerStyle={[
          readable,
          {
            paddingTop: insets.top + space.pause,
            paddingBottom: insets.bottom + space.group,
            paddingHorizontal: space.margin,
            gap: space.group,
          },
        ]}
      >
        <View style={{ gap: space.stack }}>
          <Text
            accessibilityRole="header"
            style={{ fontFamily: displayFont, fontSize: 34, lineHeight: 41, letterSpacing: -0.4, color: c.foreground }}
          >
            {title}
          </Text>
          <Text style={{ fontSize: 17, lineHeight: 24, color: c.mutedForeground }}>{line}</Text>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** A field with its label above it and, when refused, the reason beneath. */
export function Field({ label, error, children }: { label: string; error?: string | undefined; children: ReactNode }) {
  const c = useThemeColors();
  return (
    <View style={{ gap: space.stack }}>
      <Text style={{ fontSize: 15, lineHeight: 20, color: c.mutedForeground }}>{label}</Text>
      {children}
      {error ? <Text style={{ fontSize: 15, lineHeight: 20, color: c.destructive }}>{error}</Text> : null}
    </View>
  );
}
