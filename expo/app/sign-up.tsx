import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { AuthScreen, Field } from "@/components/hollow/AuthScreen";
import { Avatar } from "@/components/hollow/Avatar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { type AvatarKey, authMessage, avatars, signUpWithProfile } from "@/lib/account";
import { tick } from "@/lib/haptics";
import { space, useThemeColors } from "@/lib/theme";

const NAME_MAX = 24;

export default function SignUpScreen() {
  const c = useThemeColors();
  const [displayName, setDisplayName] = useState("");
  const [avatar, setAvatar] = useState<AvatarKey>(avatars[0].key);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    const name = displayName.trim();
    const address = email.trim();
    if (!name) return setError("Choose a name to go by.");
    if (!address || !password) return setError("Enter your email and a password.");
    setBusy(true);
    setError(null);
    try {
      const result = await signUpWithProfile({ email: address, password, displayName: name, avatar });
      if (result === "confirm-email") setSentTo(address);
      if (result === "already-registered") setError("That email already has an account. Sign in instead.");
      // "signed-in": the root layout swaps to the tabs as soon as the session arrives.
      if (result !== "signed-in") setBusy(false);
    } catch (failure) {
      setError(authMessage(failure));
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <AuthScreen title="Check your email" line={`We sent a link to ${sentTo}. Open it to confirm your account, then sign in here.`}>
        <Button onPress={() => router.back()}>Back to sign in</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Join The Hollow" line="Pick a name and a mark. Your first Descent is waiting.">
      <View style={{ gap: space.inset }}>
        <Field label="Display name">
          <Input
            accessibilityLabel="Display name"
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={NAME_MAX}
            autoCapitalize="words"
            textContentType="nickname"
            returnKeyType="next"
          />
        </Field>
        <Field label="Avatar">
          <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.stack }}>
            {avatars.map((option) => (
              <Pressable
                key={option.key}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: avatar === option.key }}
                className="min-h-[48px] min-w-[48px] active:opacity-80"
                onPress={() => {
                  tick();
                  setAvatar(option.key);
                }}
              >
                <Avatar avatar={option.key} size={48} selected={avatar === option.key} />
              </Pressable>
            ))}
          </View>
        </Field>
        <Field label="Email">
          <Input
            accessibilityLabel="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            returnKeyType="next"
          />
        </Field>
        <Field label="Password">
          <Input
            accessibilityLabel="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
        </Field>
        {error ? <Text style={{ fontSize: 15, lineHeight: 20, color: c.destructive }}>{error}</Text> : null}
      </View>
      <View style={{ gap: space.stack }}>
        <Button onPress={submit} disabled={busy} className={busy ? "opacity-60" : undefined}>
          {busy ? "Creating your account…" : "Create account"}
        </Button>
        <Button variant="ghost" onPress={() => router.back()}>
          I already have an account
        </Button>
      </View>
    </AuthScreen>
  );
}
