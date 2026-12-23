import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { supabase } from "@/integrations/supabase/client";

/** The fixed avatar set; the keys are the ones the server accepts. */
export const avatars = [
  { key: "flame", label: "Flame", sf: "flame.fill", android: "local_fire_department" },
  { key: "leaf", label: "Leaf", sf: "leaf.fill", android: "eco" },
  { key: "moon", label: "Moon", sf: "moon.fill", android: "dark_mode" },
  { key: "star", label: "Star", sf: "star.fill", android: "star" },
  { key: "drop", label: "Drop", sf: "drop.fill", android: "water_drop" },
  { key: "mountain", label: "Mountain", sf: "mountain.2.fill", android: "landscape" },
] as const satisfies readonly { key: string; label: string; sf: SFSymbol; android: AndroidSymbol }[];

export type AvatarKey = (typeof avatars)[number]["key"];

/** The avatar for a stored key; an unknown key (a newer set) shows the first one. */
export function avatarFor(key: string) {
  return avatars.find((avatar) => avatar.key === key) ?? avatars[0];
}

export type SignUpResult = "signed-in" | "confirm-email" | "already-registered";

/** Creates the account with its display name and avatar; the server makes the profile from them. */
export async function signUpWithProfile(input: {
  email: string;
  password: string;
  displayName: string;
  avatar: AvatarKey;
}): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { display_name: input.displayName, avatar: input.avatar } },
  });
  if (error) throw error;
  if (data.session) return "signed-in";
  // An address that already has an account comes back with no identities instead of an error.
  if (data.user && data.user.identities?.length === 0) return "already-registered";
  return "confirm-email";
}

/** A plain sentence for a failed sign-in or sign-up, never the raw error. */
export function authMessage(error: unknown): string {
  const text = error instanceof Error ? error.message.toLowerCase() : "";
  if (text.includes("invalid login")) return "That email or password isn't right.";
  if (text.includes("not confirmed")) return "Confirm your email first: open the link we sent you, then sign in.";
  if (text.includes("already registered")) return "That email already has an account. Sign in instead.";
  if (text.includes("password")) return "Choose a longer, harder-to-guess password.";
  if (text.includes("email")) return "That email address doesn't look right.";
  if (text.includes("rate limit") || text.includes("too many")) return "Too many tries. Wait a minute, then try again.";
  return "That didn't go through. Check your connection and try again.";
}
