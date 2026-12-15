import { api } from "./client";

export const PROMO_KINDS = ["feed_boost", "market_boost", "hot_deal", "reel_boost", "profile_spotlight"] as const;

export interface PromoProduct {
  key: string; label: string; kind: string; target: string; price: number; duration_hours: number;
  boost: number; budget_total: number | null; max_active_per_user: number; active: boolean;
}
export interface PromoRow {
  id: number; user_id: number; product_key: string; target_type: string; target_id: number; price_paid: number;
  starts_at: string; ends_at: string; status: "active" | "expired" | "cancelled"; live: boolean;
  impressions: number; views: number; likes: number; cancel_reason: string | null;
  user: { name: string | null; username: string | null } | null;
}

export const promotionsAdminApi = {
  products: async () => (await api.get<{ data: PromoProduct[] }>("platform/promotions/products")).data ?? [],
  saveProduct: (p: Record<string, unknown>) => api.post("platform/promotions/products", p),
  list: async () => (await api.get<{ data: PromoRow[] }>("platform/promotions")).data ?? [],
  cancel: (id: number, reason: string) => api.post(`platform/promotions/${id}/cancel`, { reason }),
};
