import { api } from "./client";

export interface RewardRule {
  key: string; label: string; category: string; amount: number; source: string;
  active: boolean; requires_review: boolean;
  daily_cap: number | null; weekly_cap: number | null; user_cap: number | null; budget_total: number | null;
  starts_at: string | null; ends_at: string | null;
}
export interface Hold {
  id: number; user_id: number; amount: number; source: string; rule_key: string | null; created_at: string;
  user: { name: string | null; username: string | null } | null;
}
export interface EconomyOverview {
  config: { economy_enabled?: boolean; leaderboard_size?: number };
  rules: number;
  wallet_mismatches: number;
}

export const CATEGORIES = ["participation", "creation", "discovery", "commerce", "referral", "campaign"] as const;
export const SOURCES = ["contribution", "promotional", "admin", "purchased"] as const;

export const economyApi = {
  overview: () => api.get<EconomyOverview>("platform/economy/overview"),
  rules: async () => (await api.get<{ data: RewardRule[] }>("platform/economy/rules")).data ?? [],
  saveRule: (r: Partial<RewardRule>) => api.post("platform/economy/rules", r),
  setEnabled: (economy_enabled: boolean) => api.post("platform/economy/config", { economy_enabled }),
  holds: async () => (await api.get<{ data: Hold[] }>("platform/economy/holds")).data ?? [],
  release: (id: number) => api.post(`platform/economy/holds/${id}/release`, {}),
  reject: (id: number, reason: string) => api.post(`platform/economy/holds/${id}/reject`, { reason }),
  reverse: (id: number, reason: string) => api.post(`platform/economy/ledger/${id}/reverse`, { reason }),
  adjust: (b: { user_id: number; amount: number; reason: string; idempotency_key: string }) =>
    api.post("platform/economy/adjust", b),
};
