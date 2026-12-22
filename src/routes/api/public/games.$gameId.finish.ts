import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/games/$gameId/finish")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "finishGame",
        input: z.object({
          gameId: z.uuid(),
          won: z.boolean(),
          clockRemainingSeconds: z.number().int().min(0),
          clockTotalSeconds: z.number().int().positive(),
        }),
        output: z.object({ glimmerAwarded: z.number().int(), flagged: z.boolean(), glimmer: z.number().int() }),
        handler: async ({ input, userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("finish_game", {
            p_user_id: userId,
            p_game_id: input.gameId,
            p_won: input.won,
            p_clock_remaining_seconds: input.clockRemainingSeconds,
            p_clock_total_seconds: input.clockTotalSeconds,
          });
          if (error) throwRuleError(error);
          const row = data[0];
          if (!row) throw new Error("finish_game returned no row");
          return { glimmerAwarded: row.glimmer_awarded, flagged: row.flagged, glimmer: row.glimmer };
        },
      }),
    ),
  },
});
