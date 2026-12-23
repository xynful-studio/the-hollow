import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { AuthScreen, Field } from "@/components/hollow/AuthScreen";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { authMessage } from "@/lib/account";
import { signIn } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";

export default function SignInScreen() {
  const c = useThemeColors();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The root layout swaps to the tabs as soon as the session arrives.
      await signIn(email.trim(), password);
    } catch (failure) {
      setError(authMessage(failure));
      setBusy(false);
    }
  }

  return (
    <AuthScreen title="The Hollow" line="Sign in to carry your lanterns back down.">
      <View style={{ gap: space.inset }}>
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
            textContentType="password"
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
        </Field>
        {error ? <Text style={{ fontSize: 15, lineHeight: 20, color: c.destructive }}>{error}</Text> : null}
      </View>
      <View style={{ gap: space.stack }}>
        <Button onPress={submit} disabled={busy} className={busy ? "opacity-60" : undefined}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <Button variant="ghost" onPress={() => router.push("/sign-up")}>
          Create an account
        </Button>
      </View>
    </AuthScreen>
  );
}
