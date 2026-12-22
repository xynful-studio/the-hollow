import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/descents")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "openDescent",
        output: z.object({ cardId: z.uuid(), glimmer: z.number().int(), pullsSinceRare: z.number().int() }),
        handler: async ({ userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("open_descent", { p_user_id: userId });
          if (error) throwRuleError(error);
          const row = data[0];
          if (!row) throw new Error("open_descent returned no row");
          return { cardId: row.card_id, glimmer: row.glimmer, pullsSinceRare: row.pulls_since_rare };
        },
      }),
    ),
  },
});
