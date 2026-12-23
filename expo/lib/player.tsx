import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { ApiError, getProfile, type GetProfileOutput } from "@/lib/api.gen";

interface PlayerValue {
  /** The signed-in player's profile; null until it has loaded. */
  profile: GetProfileOutput | null;
  /** True when the last load failed and nothing is shown yet. */
  failed: boolean;
  /** When the next Lantern lights, on this phone's clock; null when all are lit or unknown. */
  nextLanternAt: number | null;
  refresh: () => Promise<void>;
  /** The balance an operation just returned, shown at once without a reload. */
  setGlimmer: (glimmer: number) => void;
}

const PlayerContext = createContext<PlayerValue | null>(null);

/** Loads the signed-in player's Glimmer and Lanterns once for every tab, and again whenever a Lantern is due. */
export function PlayerProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [profile, setProfile] = useState<GetProfileOutput | null>(null);
  const [failed, setFailed] = useState(false);
  const [nextLanternAt, setNextLanternAt] = useState<number | null>(null);
  const current = useRef(userId);
  current.current = userId;

  const refresh = useCallback(async () => {
    const forUser = current.current;
    if (!forUser) return;
    try {
      const next = await getProfile();
      if (current.current !== forUser) return;
      setProfile(next);
      setFailed(false);
      setNextLanternAt(next.secondsToNextLantern === null ? null : Date.now() + next.secondsToNextLantern * 1000);
    } catch {
      if (current.current === forUser) setFailed(true);
    }
  }, []);

  useEffect(() => {
    setProfile(null);
    setFailed(false);
    setNextLanternAt(null);
    if (userId) void refresh();
  }, [userId, refresh]);

  // Lanterns regenerate on the server; ask again the moment the next one is due, and when the app comes back.
  useEffect(() => {
    if (nextLanternAt === null) return;
    const timer = setTimeout(() => void refresh(), Math.max(1000, nextLanternAt - Date.now() + 500));
    return () => clearTimeout(timer);
  }, [nextLanternAt, refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const setGlimmer = useCallback((glimmer: number) => {
    setProfile((previous) => (previous ? { ...previous, glimmer } : previous));
  }, []);

  const value = useMemo(
    () => ({ profile, failed, nextLanternAt, refresh, setGlimmer }),
    [profile, failed, nextLanternAt, refresh, setGlimmer],
  );
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerValue {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("usePlayer needs PlayerProvider above it");
  return value;
}

/** Minutes and seconds until `target`, ticking once a second; null when there is nothing to wait for. */
export function useCountdown(target: number | null): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (target === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [target]);
  if (target === null) return null;
  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The name of the rule the server refused with (such as "no_lanterns"), or null for any other failure. */
export function refusal(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const body = JSON.stringify(error.body ?? "");
  return /"([a-z_]+)"/.exec(body.replace(/"(error|message)"\s*:/g, ""))?.[1] ?? null;
}
