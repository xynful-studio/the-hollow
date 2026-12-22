import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { throwRuleError } from "@/lib/hollow-rules";

export const Route = createFileRoute("/api/public/daily-claim")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "claimDaily",
        output: z.object({ claimed: z.boolean(), glimmer: z.number().int() }),
        handler: async ({ userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("claim_daily", { p_user_id: userId });
          if (error) throwRuleError(error);
          const row = data[0];
          if (!row) throw new Error("claim_daily returned no row");
          return { claimed: row.claimed, glimmer: row.glimmer };
        },
      }),
    ),
  },
});
