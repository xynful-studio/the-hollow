// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface BuyItemInput {
  boonKey: string;
}
export interface BuyItemOutput {
  cardId: string;
  name: string;
  boonKey: string;
  copies: number;
  glimmer: number;
}
export function buyItem(input: BuyItemInput): Promise<BuyItemOutput> {
  return api.post<BuyItemOutput>(`/api/public/shop`, input);
}

export interface ClaimDailyOutput {
  claimed: boolean;
  glimmer: number;
}
export function claimDaily(): Promise<ClaimDailyOutput> {
  return api.post<ClaimDailyOutput>(`/api/public/daily-claim`);
}

export interface DeleteAccountOutput {
  deleted: boolean;
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`);
}

export interface FinishGameInput {
  gameId: string;
  won: boolean;
}
export interface FinishGameOutput {
  glimmerAwarded: number;
  flagged: boolean;
  glimmer: number;
}
export function finishGame(input: FinishGameInput): Promise<FinishGameOutput> {
  const { gameId, ...rest } = input;
  return api.post<FinishGameOutput>(`/api/public/games/${encodeURIComponent(String(gameId))}/finish`, rest);
}

export interface GetProfileOutput {
  displayName: string;
  avatar: string;
  glimmer: number;
  lanterns: number;
  secondsToNextLantern: number | null;
  pullsSinceRare: number;
}
export function getProfile(): Promise<GetProfileOutput> {
  return api.get<GetProfileOutput>(`/api/public/profile`);
}

export interface LevelAffinityInput {
  cardId: string;
}
export interface LevelAffinityOutput {
  level: number;
}
export function levelAffinity(input: LevelAffinityInput): Promise<LevelAffinityOutput> {
  return api.post<LevelAffinityOutput>(`/api/public/affinity`, input);
}

export interface ListCollectionOutput {
  cards: {
    cardId: string;
    name: string;
    kind: string;
    rarity: string;
    boonKey: string;
    artUrl: string | null;
    copies: number;
    level: number;
  }[];
}
export function listCollection(): Promise<ListCollectionOutput> {
  return api.get<ListCollectionOutput>(`/api/public/collection`);
}

export interface OpenDescentOutput {
  cardId: string;
  name: string;
  kind: string;
  rarity: string;
  boonKey: string;
  artUrl: string | null;
  glimmer: number;
  pullsSinceRare: number;
}
export function openDescent(): Promise<OpenDescentOutput> {
  return api.post<OpenDescentOutput>(`/api/public/descents`);
}

export interface StartGameOutput {
  gameId: string;
}
export function startGame(): Promise<StartGameOutput> {
  return api.post<StartGameOutput>(`/api/public/games`);
}

export interface UseItemInput {
  gameId: string;
  cardId: string;
}
export interface UseItemOutput {
  boonKey: string;
}
export function useItem(input: UseItemInput): Promise<UseItemOutput> {
  const { gameId, ...rest } = input;
  return api.post<UseItemOutput>(`/api/public/games/${encodeURIComponent(String(gameId))}/items`, rest);
}
