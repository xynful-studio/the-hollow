import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/shop")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "buyItem",
        input: z.object({ boonKey: z.string() }),
        output: z.object({
          cardId: z.uuid(),
          name: z.string(),
          boonKey: z.string(),
          copies: z.number().int(),
          glimmer: z.number().int(),
        }),
        handler: async ({ input, userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("buy_item", {
            p_user_id: userId,
            p_boon_key: input.boonKey,
          });
          if (error) throwRuleError(error);
          const row = data[0];
          if (!row) throw new Error("buy_item returned no row");
          return {
            cardId: row.card_id,
            name: row.name,
            boonKey: input.boonKey,
            copies: row.copies,
            glimmer: row.glimmer,
          };
        },
      }),
    ),
  },
});
