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
  rule_key?: string | null;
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
export interface MyRank {
  economy_enabled: boolean;
  size: number;
  rank: number | null;
  earned: number | null;
  total: number;
}
export interface WinnerWeek {
  week_start: string;
  week_end: string;
  winners: LeaderRow[];
}
export interface Streak {
  economy_enabled: boolean;
  current: number;
  best: number;
  today_done: boolean;
  week: { date: string; done: boolean }[];
}
export interface InviteSummary {
  economy_enabled: boolean;
  code: string;
  opens: number;
  registered: number;
  activated: number;
  retained: number;
  approved: number;
  pending: number;
  can_claim: boolean;
  milestones: { retained: number; items: { threshold: number; amount: number | null; reached: boolean }[] };
  invitees: { name: string | null; username: string | null; avatar: string | null; stage: "registered" | "activated" | "retained" }[];
}

export const walletApi = {
  me: (signal?: AbortSignal) => api.get<Wallet>("wallet", undefined, signal),
  ledger: (cursor?: string | null) =>
    api.get<{ data: WalletEntry[]; next_cursor: string | null }>("wallet/ledger", { cursor }),
  leaderboard: async (signal?: AbortSignal) => {
    const r = await api.get<{ economy_enabled: boolean; data: LeaderRow[] }>("wallet/leaderboard", undefined, signal);
    return { ...r, data: (r.data ?? []).map((x) => ({ ...x, avatar: mediaUrl(x.avatar) })) };
  },
  myRank: (signal?: AbortSignal) => api.get<MyRank>("wallet/leaderboard/me", undefined, signal),
  winnersHistory: async (cursor?: string | null) => {
    const r = await api.get<{ economy_enabled: boolean; data: WinnerWeek[]; next_cursor: string | null }>("wallet/leaderboard/history", { cursor });
    return {
      ...r,
      data: (r.data ?? []).map((w) => ({ ...w, winners: (w.winners ?? []).map((x) => ({ ...x, avatar: mediaUrl(x.avatar) })) })),
    };
  },
  streak: (signal?: AbortSignal) => api.get<Streak>("wallet/streak", undefined, signal),
  invite: async (signal?: AbortSignal) => {
    const r = await api.get<InviteSummary>("wallet/invite", undefined, signal);
    return { ...r, invitees: (r.invitees ?? []).map((i) => ({ ...i, avatar: mediaUrl(i.avatar) })) };
  },
  inviteOpen: (code: string) => api.get<{ valid: boolean }>("wallet/invite/open", { code }),
  claimInvite: (code: string) => api.post<{ claimed: boolean }>("wallet/invite/claim", { code }),
};
