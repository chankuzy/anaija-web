import { api } from "./client";
import { mediaUrl } from "./feed";

export interface Wallet {
  economy_enabled: boolean;
  available: number;
  pending: number;
  lifetime_earned: number;
  lifetime_spent: number;
}
export interface WalletEntry {
  id: number;
  kind: string;
  source: string;
  available_change: number;
  pending_change: number;
  label: string | null;
  reason: string | null;
  created_at: string;
}
export interface LeaderRow {
  rank: number;
  user_id: number;
  username: string | null;
  name: string | null;
  avatar: string | null;
  earned: number;
}

export const walletApi = {
  me: (signal?: AbortSignal) => api.get<Wallet>("wallet", undefined, signal),
  ledger: (cursor?: string | null) =>
    api.get<{ data: WalletEntry[]; next_cursor: string | null }>("wallet/ledger", { cursor }),
  leaderboard: async (signal?: AbortSignal) => {
    const r = await api.get<{ economy_enabled: boolean; data: LeaderRow[] }>("wallet/leaderboard", undefined, signal);
    return { ...r, data: (r.data ?? []).map((x) => ({ ...x, avatar: mediaUrl(x.avatar) })) };
  },
};
