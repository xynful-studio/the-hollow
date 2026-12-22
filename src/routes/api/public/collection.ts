import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

const OwnedCard = z.object({
  cardId: z.uuid(),
  name: z.string(),
  kind: z.string(),
  rarity: z.string(),
  boonKey: z.string(),
  artUrl: z.string().nullable(),
  copies: z.number().int(),
  level: z.number().int(),
});

export const Route = createFileRoute("/api/public/collection")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listCollection",
        output: z.object({ cards: z.array(OwnedCard) }),
        handler: async ({ supabase, userId }) => {
          const [owned, levels] = await Promise.all([
            supabase
              .from("user_cards")
              .select("card_id, copies, hollow_cards(name, kind, rarity, boon_key, art_url)")
              .eq("user_id", userId)
              .gte("copies", 1),
            supabase.from("affinity_levels").select("card_id, level").eq("user_id", userId),
          ]);
          if (owned.error) throw owned.error;
          if (levels.error) throw levels.error;
          const levelByCard = new Map(levels.data.map((row) => [row.card_id, row.level]));
          const cards = owned.data.flatMap((row) => {
            const card = row.hollow_cards;
            if (!card) return [];
            return [
              {
                cardId: row.card_id,
                name: card.name,
                kind: card.kind,
                rarity: card.rarity,
                boonKey: card.boon_key,
                artUrl: card.art_url,
                copies: row.copies,
                // An owned card with no affinity yet is level 1.
                level: levelByCard.get(row.card_id) ?? 1,
              },
            ];
          });
          cards.sort((a, b) => a.name.localeCompare(b.name));
          return { cards };
        },
      }),
    ),
  },
});
