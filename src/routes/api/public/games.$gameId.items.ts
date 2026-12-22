import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/games/$gameId/items")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "useItem",
        input: z.object({ gameId: z.uuid(), cardId: z.uuid() }),
        output: z.object({ boonKey: z.string() }),
        handler: async ({ input, userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("use_item", {
            p_user_id: userId,
            p_game_id: input.gameId,
            p_card_id: input.cardId,
          });
          if (error) throwRuleError(error);
          return { boonKey: data };
        },
      }),
    ),
  },
});
