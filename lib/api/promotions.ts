import { api } from "./client";

export interface PromoOption { key: string; label: string; kind: string; price: number; duration_hours: number }
export interface MyPromotion {
  id: number; label: string; target_type: string; target_id: number; price: number;
  ends_at: string; status: "active" | "expired" | "cancelled"; live: boolean; impressions: number; views: number; likes: number;
}

export const promotionsApi = {
  options: (postId: number | string, signal?: AbortSignal) => api.get<{ data: PromoOption[] }>(`promotions/options/${postId}`, undefined, signal),
  buy: (product: string, targetId: number, idempotencyKey: string) =>
    api.post<{ promotion_id: number; ends_at: string; price?: number }>("promotions/buy", { product, target_id: targetId, idempotency_key: idempotencyKey }),
  mine: (signal?: AbortSignal) => api.get<{ data: MyPromotion[] }>("promotions/mine", undefined, signal),
};
