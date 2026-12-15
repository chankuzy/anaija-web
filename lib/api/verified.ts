import { api } from "./client";

export type OrderStatus = "awaiting_payment" | "paid" | "processing" | "shipped" | "delivered" | "cancelled" | "disputed" | "refunded";

export interface VOffer { id: number; label: string; shishi_amount: number; cash_kobo: number }
export interface VItem {
  id: number; title: string; description: string | null; category: string | null; images: string[];
  price_kobo: number; in_stock: boolean; options: VOffer[];
}
export interface MyOrder {
  id: number; product_id: number; status: OrderStatus; cash_kobo: number; shishi_amount: number;
  tracking_ref: string | null; created_at: string; title: string; image: string | null;
}
export interface MyOrderDetail extends MyOrder {
  unit_price_kobo: number; recipient_name: string; recipient_phone: string; delivery_address: string;
  delivery_city: string; delivery_note: string | null; updated_at: string;
  timeline: { to_status: OrderStatus; created_at: string }[];
}
export interface PlaceInput {
  product_id: number; option_id: number | null; idempotency_key: string;
  name: string; phone: string; address: string; city: string;
}

export const verifiedApi = {
  products: (cursor?: string | null) =>
    api.get<{ data: VItem[]; next_cursor: string | null }>("verified/products", { cursor }),
  product: (id: number) => api.get<VItem>(`verified/products/${id}`),
  place: (b: PlaceInput) =>
    api.post<{ order_id: number; status: OrderStatus; cash_kobo: number; shishi_amount: number; duplicate?: boolean }>("verified/orders", b),
  orders: (cursor?: string | null) =>
    api.get<{ data: MyOrder[]; next_cursor: string | null }>("verified/orders", { cursor }),
  order: (id: number) => api.get<MyOrderDetail>(`verified/orders/${id}`),
  pay: (id: number) => api.post<{ authorization_url: string }>(`verified/orders/${id}/pay`, {}),
  sync: (id: number) => api.post<{ result: string }>(`verified/orders/${id}/sync`, {}),
  cancel: (id: number) => api.post<{ status: OrderStatus }>(`verified/orders/${id}/cancel`, {}),
};
