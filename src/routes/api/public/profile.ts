import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

const Profile = z.object({
  displayName: z.string(),
  avatar: z.string(),
  glimmer: z.number().int(),
  lanterns: z.number().int(),
  // Seconds until the next Lantern lights; null when every Lantern is lit.
  secondsToNextLantern: z.number().int().nullable(),
  pullsSinceRare: z.number().int(),
});

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProfile",
        output: Profile,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("profiles")
            .select("display_name, avatar, glimmer, pulls_since_rare, last_energy_at")
            .eq("id", userId)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "profile_not_found");
          // Lanterns regenerate over time, so the count is worked out in the database, never stored.
          const [lanterns, next] = await Promise.all([
            supabase.rpc("current_lanterns", { p_last_energy_at: data.last_energy_at }),
            supabase.rpc("seconds_to_next_lantern", { p_last_energy_at: data.last_energy_at }),
          ]);
          if (lanterns.error) throw lanterns.error;
          if (next.error) throw next.error;
          return {
            displayName: data.display_name,
            avatar: data.avatar,
            glimmer: data.glimmer,
            lanterns: lanterns.data,
            secondsToNextLantern: next.data,
            pullsSinceRare: data.pulls_since_rare,
          };
        },
      }),
    ),
  },
});
