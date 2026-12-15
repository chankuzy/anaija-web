import { api } from "./client";

export const ORDER_STATUSES = ["awaiting_payment", "paid", "processing", "shipped", "delivered", "cancelled", "disputed", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Vendor {
  id: number; name: string; contact_name: string | null; phone: string | null; email: string | null;
  address: string | null; notes: string | null; status: "vetting" | "active" | "suspended";
}
export interface VOption {
  id: number; label: string; shishi_amount: number; cash_kobo: number; per_user_limit: number | null;
  budget_shishi: number | null; active: boolean; starts_at: string | null; ends_at: string | null;
}
export interface VProduct {
  id: number; vendor_id: number; vendor: string | null; vendor_status: string | null; title: string;
  description: string | null; category: string | null; images: string[]; previews: string[];
  cost_kobo: number | null; price_kobo: number; stock: number; active: boolean; options: VOption[];
}
export interface OrderRow {
  id: number; user_id: number; status: OrderStatus; title: string; cash_kobo: number; shishi_amount: number;
  recipient_name: string; recipient_phone: string; delivery_city: string; tracking_ref: string | null; created_at: string;
  user: { name: string | null; username: string | null };
}
export interface OrderDetail extends OrderRow {
  delivery_address: string; delivery_note: string | null; unit_price_kobo: number;
  events: { from_status: string | null; to_status: string; note: string | null; created_at: string; actor: { name: string | null; username: string | null } | null }[];
}

export const verifiedAdminApi = {
  vendors: async () => (await api.get<{ data: Vendor[] }>("platform/verified/vendors")).data ?? [],
  saveVendor: (b: Record<string, unknown>) => api.post("platform/verified/vendors", b),
  products: async () => (await api.get<{ data: VProduct[] }>("platform/verified/products")).data ?? [],
  saveProduct: (b: Record<string, unknown>) => api.post("platform/verified/products", b),
  saveOption: (b: Record<string, unknown>) => api.post("platform/verified/options", b),
  orders: async (status: string) =>
    (await api.get<{ data: OrderRow[]; next_cursor: string | null }>("platform/verified/orders", { status: status || undefined })).data ?? [],
  order: (id: number) => api.get<OrderDetail>(`platform/verified/orders/${id}`),
  setStatus: (id: number, to: string, note: string) => api.post(`platform/verified/orders/${id}/status`, { to, note }),
  setTracking: (id: number, tracking_ref: string) => api.post(`platform/verified/orders/${id}/tracking`, { tracking_ref }),
};
