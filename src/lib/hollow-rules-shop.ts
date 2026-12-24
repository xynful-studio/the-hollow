import { apiError } from "@/lib/api-route";

// What the database rules refuse, by the name they raise; each reaches the phone as a 409 with that name.
const refusals = [
  "no_lanterns",
  "not_enough_glimmer",
  "game_already_finished",
  "no_duplicate",
  "max_level",
  "not_an_item",
  "no_copies",
  "card_not_owned",
  "not_a_critter",
  "not_for_sale",
  "empty_pool",
] as const;
const missing = ["game_not_found", "profile_not_found"] as const;

/** Turns a refusal raised by one of the atomic database rules into the API error the phone reads. */
export function throwRuleError(error: { message: string }): never {
  const refused = refusals.find((name) => error.message.includes(name));
  if (refused) throw apiError(409, refused);
  const notFound = missing.find((name) => error.message.includes(name));
  if (notFound) throw apiError(404, notFound);
  throw error;
}
