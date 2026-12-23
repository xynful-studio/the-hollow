import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/games/$gameId/finish")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "finishGame",
        // The clock is never taken from the phone: the database measures the game and applies the time bonus itself.
        input: z.object({ gameId: z.uuid(), won: z.boolean() }),
        output: z.object({ glimmerAwarded: z.number().int(), flagged: z.boolean(), glimmer: z.number().int() }),
        handler: async ({ input, userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("finish_game", {
            p_user_id: userId,
            p_game_id: input.gameId,
            p_won: input.won,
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
