import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/descents")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "openDescent",
        output: z.object({
          cardId: z.uuid(),
          name: z.string(),
          kind: z.string(),
          rarity: z.string(),
          boonKey: z.string(),
          artUrl: z.string().nullable(),
          glimmer: z.number().int(),
          pullsSinceRare: z.number().int(),
        }),
        handler: async ({ supabase, userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("open_descent", { p_user_id: userId });
          if (error) throwRuleError(error);
          const row = data[0];
          if (!row) throw new Error("open_descent returned no row");
          const card = await supabase
            .from("hollow_cards")
            .select("name, kind, rarity, boon_key, art_url")
            .eq("id", row.card_id)
            .single();
          if (card.error) throw card.error;
          return {
            cardId: row.card_id,
            name: card.data.name,
            kind: card.data.kind,
            rarity: card.data.rarity,
            boonKey: card.data.boon_key,
            artUrl: card.data.art_url,
            glimmer: row.glimmer,
            pullsSinceRare: row.pulls_since_rare,
          };
        },
      }),
    ),
  },
});
