import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/affinity")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "levelAffinity",
        input: z.object({ cardId: z.uuid() }),
        output: z.object({ level: z.number().int() }),
        handler: async ({ input, userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("level_affinity", { p_user_id: userId, p_card_id: input.cardId });
          if (error) throwRuleError(error);
          return { level: data };
        },
      }),
    ),
  },
});
