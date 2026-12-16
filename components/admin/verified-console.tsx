"use client";

import { notFound } from "next/navigation";
import { useState } from "react";
import { Footnote, Group, SectionLabel, SettingsPage, useToast } from "@/components/settings/settings-kit";
import { ApiError } from "@/lib/api/client";
import {
  ORDER_STATUSES, verifiedAdminApi,
  type OrderDetail, type OrderRow, type VOption, type VProduct, type Vendor,
} from "@/lib/api/platform-verified";
import { useCached } from "@/lib/cache/swr";
import { prepareImage } from "@/lib/admin/prepare-image";
import { uploadBlob } from "@/lib/api/upload";
import { useStaff } from "./staff-context";

const field = "h-11 w-full rounded-[18px] bg-surface-interactive px-4 text-[15px] text-fg outline-none placeholder:text-muted";
const area = "w-full rounded-[18px] bg-surface-interactive px-4 py-3 text-[15px] text-fg outline-none placeholder:text-muted";
const btn = "h-10 rounded-full px-4 text-secondary font-extrabold disabled:opacity-40";
const naira = (k: number) => `₦${(k / 100).toLocaleString("en-NG")}`;
const toKobo = (s: string) => Math.round(Number(s.replace(/,/g, "")) * 100);
const label = (s: string) => s.replaceAll("_", " ");
const localInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong.");

// Mirrors the transition table in verified_set_status (SQL is the authority; this only decides which buttons to show).
const NEXT: Record<string, { to: string; text: string; danger?: boolean }[]> = {
  awaiting_payment: [{ to: "paid", text: "Confirm payment received" }, { to: "cancelled", text: "Cancel", danger: true }],
  paid: [{ to: "processing", text: "Start processing" }, { to: "cancelled", text: "Cancel", danger: true }],
  processing: [{ to: "shipped", text: "Mark shipped" }, { to: "cancelled", text: "Cancel", danger: true }],
  shipped: [{ to: "delivered", text: "Mark delivered" }, { to: "disputed", text: "Open dispute", danger: true }],
  delivered: [{ to: "disputed", text: "Open dispute", danger: true }],
  disputed: [{ to: "delivered", text: "Resolve as delivered" }, { to: "refunded", text: "Refund", danger: true }],
};

type Show = (m: string) => void;

function OrderCard({ o, canManage, show, onChanged }: { o: OrderRow; canManage: boolean; show: Show; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [track, setTrack] = useState("");
  const [busy, setBusy] = useState(false);
  const detail = useCached<OrderDetail>(`admin:verified:order:${o.id}`, () => verifiedAdminApi.order(o.id), { enabled: open, staleMs: 0 });
  const d = detail.data;
  const status = d?.status ?? o.status;

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      await detail.refresh();
      onChanged();
      show(done);
      setNote("");
    } catch (e) {
      show(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  function act(to: string, danger?: boolean) {
    if (danger && (to === "cancelled" || to === "refunded") && !note.trim()) return show("Add a reason first.");
    void run(() => verifiedAdminApi.setStatus(o.id, to, note.trim()), `Order #${o.id}: ${label(to)}`);
  }

  return (
    <div className="px-4 py-3.5">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 text-left">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-fg">#{o.id} · {o.title}</p>
          <p className="text-[12px] text-muted">@{o.user.username ?? o.user_id} · {o.recipient_name}, {o.delivery_city} · {new Date(o.created_at).toLocaleDateString("en-NG")}</p>
          <p className="text-[12px] text-muted">{o.cash_kobo > 0 ? naira(o.cash_kobo) : "No cash"}{o.shishi_amount > 0 ? ` + ${o.shishi_amount} Shishi` : ""}</p>
        </div>
        <span className="shrink-0 rounded-full bg-surface-interactive px-2.5 py-1 text-[11px] font-bold capitalize text-fg">{label(o.status)}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {!d ? (
            <p className="text-[13px] text-muted">{detail.error ?? "Loading…"}</p>
          ) : (
            <>
              <div className="rounded-2xl bg-surface-subtle p-3.5 text-[13px] leading-[1.5] text-fg">
                <p className="font-semibold">{d.recipient_name} · {d.recipient_phone}</p>
                <p className="text-muted">{d.delivery_address}, {d.delivery_city}</p>
                {d.delivery_note && <p className="text-muted">Note: {d.delivery_note}</p>}
                {d.tracking_ref && <p className="text-muted">Tracking: {d.tracking_ref}</p>}
              </div>
              <div className="space-y-1">
                {d.events.map((e, i) => (
                  <p key={i} className="text-[12px] text-muted">
                    {new Date(e.created_at).toLocaleString("en-NG")} · <span className="capitalize text-fg">{label(e.to_status)}</span>
                    {e.actor ? ` · @${e.actor.username ?? "staff"}` : ""}{e.note ? ` · ${e.note}` : ""}
                  </p>
                ))}
              </div>
              {canManage && (NEXT[status] ?? []).length > 0 && (
                <div className="space-y-2">
                  <input className={field} placeholder="Note (required to cancel or refund)" value={note} onChange={(e) => setNote(e.target.value)} />
                  {status === "awaiting_payment" && <p className="text-[12px] text-muted">Confirm only after you have seen the money land. Shishi was already taken when the order was placed.</p>}
                  <div className="flex flex-wrap gap-2">
                    {NEXT[status].map((n) => (
                      <button key={n.to} type="button" disabled={busy} onClick={() => act(n.to, n.danger)} className={`${btn} ${n.danger ? "bg-danger text-white" : "bg-[#6652D8] text-white"}`}>
                        {n.text}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {canManage && (status === "processing" || status === "shipped") && (
                <div className="flex gap-2">
                  <input className={field} placeholder="Tracking reference or courier note" value={track} onChange={(e) => setTrack(e.target.value)} />
                  <button type="button" disabled={busy || !track.trim()} onClick={() => void run(() => verifiedAdminApi.setTracking(o.id, track.trim()), "Tracking saved").then(() => setTrack(""))} className={`${btn} bg-surface-interactive text-fg`}>Save</button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function OrdersTab({ canManage, show }: { canManage: boolean; show: Show }) {
  const [filter, setFilter] = useState("");
  const list = useCached<OrderRow[]>(`admin:verified:orders:${filter}`, () => verifiedAdminApi.orders(filter), { staleMs: 5_000 });
  const rows = list.data ?? [];
  return (
    <>
      <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1">
        {["", ...ORDER_STATUSES].map((s) => (
          <button key={s || "all"} type="button" onClick={() => setFilter(s)} className={`h-9 shrink-0 rounded-full px-4 text-[13px] font-bold capitalize ${filter === s ? "bg-fg text-bg" : "bg-surface-subtle text-fg"}`}>
            {s ? label(s) : "All"}
          </button>
        ))}
      </div>
      <Group>
        {rows.length === 0 ? (
          <p className="px-4 py-5 text-body text-muted">{list.data ? "No orders here." : (list.error ?? "Loading…")}</p>
        ) : (
          rows.map((o) => <OrderCard key={o.id} o={o} canManage={canManage} show={show} onChanged={() => void list.refresh()} />)
        )}
      </Group>
      <Footnote>Latest 50 orders. Every status change is recorded in the audit log. Cancelling or refunding returns the Shishi once and restocks on cancel; the naira refund is handled outside the app.</Footnote>
    </>
  );
}

const blankVendor = { id: "", name: "", contact_name: "", phone: "", email: "", address: "", notes: "", status: "vetting" };
function VendorsTab({ show }: { show: Show }) {
  const vendors = useCached<Vendor[]>("admin:verified:vendors", () => verifiedAdminApi.vendors(), { staleMs: 10_000 });
  const [form, setForm] = useState(blankVendor);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blankVendor, v: string) => setForm((f) => ({ ...f, [k]: v }));
  async function save() {
    setBusy(true);
    try {
      await verifiedAdminApi.saveVendor({ ...form, id: form.id ? Number(form.id) : null });
      await vendors.refresh();
      show("Vendor saved");
      setForm(blankVendor);
    } catch (e) {
      show(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Group>
        {(vendors.data ?? []).length === 0 ? (
          <p className="px-4 py-5 text-body text-muted">No vendors yet. Add one, then set it to Active so its products can be sold.</p>
        ) : (
          (vendors.data ?? []).map((v) => (
            <div key={v.id} className="flex items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-fg">{v.name}</p>
                <p className="truncate text-[12px] text-muted">{[v.contact_name, v.phone, v.email].filter(Boolean).join(" · ") || "No contact yet"}</p>
              </div>
              <span className="shrink-0 rounded-full bg-surface-interactive px-2.5 py-1 text-[11px] font-bold capitalize text-fg">{v.status}</span>
              <button type="button" className="press text-secondary font-bold text-fg" onClick={() => setForm({ id: String(v.id), name: v.name, contact_name: v.contact_name ?? "", phone: v.phone ?? "", email: v.email ?? "", address: v.address ?? "", notes: v.notes ?? "", status: v.status })}>Edit</button>
            </div>
          ))
        )}
      </Group>
      <div className="h-6" />
      <SectionLabel>{form.id ? "Edit vendor" : "New vendor"}</SectionLabel>
      <div className="ios-card space-y-2.5 p-4">
        <input className={field} placeholder="Vendor name" value={form.name} onChange={(e) => set("name", e.target.value)} />
        <div className="grid grid-cols-2 gap-2.5">
          <input className={field} placeholder="Contact person" value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} />
          <input className={field} placeholder="Phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
        </div>
        <input className={field} placeholder="Email" value={form.email} onChange={(e) => set("email", e.target.value)} />
        <input className={field} placeholder="Address" value={form.address} onChange={(e) => set("address", e.target.value)} />
        <textarea className={area} rows={2} placeholder="Internal notes (never shown to customers)" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
        <select className={field} value={form.status} onChange={(e) => set("status", e.target.value)}>
          <option value="vetting">Vetting</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
        <div className="flex gap-2">
          <button type="button" disabled={busy || form.name.trim().length < 2} onClick={() => void save()} className={`${btn} bg-[#6652D8] text-white`}>{busy ? "Saving…" : "Save vendor"}</button>
          <button type="button" onClick={() => setForm(blankVendor)} className={`${btn} bg-surface-interactive text-fg`}>Clear</button>
        </div>
      </div>
      <Footnote>Only Active vendors&apos; products can be bought. Suspending a vendor hides its products at once.</Footnote>
    </>
  );
}

const blankProduct = { id: "", vendor_id: "", title: "", description: "", category: "", images: "", cost: "", price: "", stock: "0", active: false };
const blankOption = { id: "", label: "", shishi: "", cash: "0", per_user: "", budget: "", active: false, starts: "", ends: "" };

function ProductsTab({ canVendors, canEconomy, show }: { canVendors: boolean; canEconomy: boolean; show: Show }) {
  const products = useCached<VProduct[]>("admin:verified:products", () => verifiedAdminApi.products(), { staleMs: 10_000 });
  const vendors = useCached<Vendor[]>("admin:verified:vendors", () => verifiedAdminApi.vendors(), { enabled: canVendors, staleMs: 10_000 });
  const [pf, setPf] = useState(blankProduct);
  const [of, setOf] = useState(blankOption);
  const [optFor, setOptFor] = useState<VProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const setP = (k: keyof typeof blankProduct, v: string | boolean) => setPf((f) => ({ ...f, [k]: v }));
  const setO = (k: keyof typeof blankOption, v: string | boolean) => setOf((f) => ({ ...f, [k]: v }));

  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  async function addImages(files: FileList | null) {
    if (!files || files.length === 0) return;
    const room = 8 - lines(pf.images).length;
    if (room <= 0) return show("Up to 8 images.");
    setUploading(true);
    try {
      const added: string[] = [];
      for (const f of Array.from(files).slice(0, room)) {
        const { blob } = await prepareImage(f);
        added.push(await uploadBlob(blob, "product.jpg", "image/jpeg"));
      }
      setPf((x) => ({ ...x, images: [...lines(x.images), ...added].join("\n") }));
      show(`${added.length} image${added.length === 1 ? "" : "s"} added. The first one is the cover.`);
    } catch (e) {
      show(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function run(fn: () => Promise<unknown>, done: string, reset: () => void) {
    setBusy(true);
    try {
      await fn();
      await products.refresh();
      show(done);
      reset();
    } catch (e) {
      show(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  const saveProduct = () =>
    run(() => verifiedAdminApi.saveProduct({
      id: pf.id ? Number(pf.id) : null, vendor_id: Number(pf.vendor_id), title: pf.title.trim(), description: pf.description,
      category: pf.category, images: pf.images.split("\n").map((s) => s.trim()).filter(Boolean),
      cost_kobo: toKobo(pf.cost || "0"), price_kobo: toKobo(pf.price), stock: Number(pf.stock), active: pf.active,
    }), "Product saved", () => setPf(blankProduct));
  const saveOption = () =>
    run(() => verifiedAdminApi.saveOption({
      id: of.id ? Number(of.id) : null, product_id: optFor?.id, label: of.label.trim(), shishi_amount: Number(of.shishi),
      cash_kobo: toKobo(of.cash || "0"), per_user_limit: of.per_user.trim() === "" ? null : Number(of.per_user),
      budget_shishi: of.budget.trim() === "" ? null : Number(of.budget), active: of.active,
      starts_at: of.starts ? new Date(of.starts).toISOString() : null, ends_at: of.ends ? new Date(of.ends).toISOString() : null,
    }), "Offer saved", () => setOf(blankOption));
  const editOption = (o: VOption) =>
    setOf({ id: String(o.id), label: o.label, shishi: String(o.shishi_amount), cash: String(o.cash_kobo / 100), per_user: o.per_user_limit === null ? "" : String(o.per_user_limit),
      budget: o.budget_shishi === null ? "" : String(o.budget_shishi), active: o.active, starts: localInput(o.starts_at), ends: localInput(o.ends_at) });

  return (
    <>
      <Group>
        {(products.data ?? []).length === 0 ? (
          <p className="px-4 py-5 text-body text-muted">{products.data ? "No products yet." : (products.error ?? "Loading…")}</p>
        ) : (
          (products.data ?? []).map((p) => (
            <div key={p.id} className="px-4 py-3.5">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-fg">{p.title}</p>
                  <p className="text-[12px] text-muted">{p.vendor ?? "Vendor"} ({p.vendor_status}) · {naira(p.price_kobo)}{p.cost_kobo !== null ? ` · cost ${naira(p.cost_kobo)}` : ""} · stock {p.stock}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${p.active ? "bg-[#6652D8]/15 text-[#6652D8]" : "bg-surface-interactive text-muted"}`}>{p.active ? "Active" : "Off"}</span>
                {canVendors && (
                  <button type="button" className="press text-secondary font-bold text-fg" onClick={() => setPf({ id: String(p.id), vendor_id: String(p.vendor_id), title: p.title, description: p.description ?? "", category: p.category ?? "", images: p.images.join("\n"), cost: p.cost_kobo === null ? "" : String(p.cost_kobo / 100), price: String(p.price_kobo / 100), stock: String(p.stock), active: p.active })}>Edit</button>
                )}
              </div>
              {p.options.map((o) => (
                <div key={o.id} className="mt-1.5 flex items-center gap-2 rounded-xl bg-surface-subtle px-3 py-2">
                  <p className="min-w-0 flex-1 truncate text-[12px] text-fg">{o.label} · {o.shishi_amount} Shishi + {naira(o.cash_kobo)}{o.per_user_limit ? ` · ${o.per_user_limit}/user` : ""}{o.budget_shishi !== null ? ` · budget ${o.budget_shishi}` : ""}</p>
                  <span className="text-[11px] font-bold text-muted">{o.active ? "On" : "Off"}</span>
                  {canEconomy && <button type="button" className="press text-[12px] font-bold text-fg" onClick={() => { setOptFor(p); editOption(o); }}>Edit</button>}
                </div>
              ))}
              {canEconomy && <button type="button" onClick={() => { setOptFor(p); setOf(blankOption); }} className="press mt-2 text-[13px] font-bold text-[#6652D8]">+ Shishi offer</button>}
            </div>
          ))
        )}
      </Group>

      {canVendors && (
        <>
          <div className="h-6" />
          <SectionLabel>{pf.id ? "Edit product" : "New product"}</SectionLabel>
          <div className="ios-card space-y-2.5 p-4">
            <select className={field} value={pf.vendor_id} onChange={(e) => setP("vendor_id", e.target.value)}>
              <option value="">Choose vendor</option>
              {(vendors.data ?? []).map((v) => <option key={v.id} value={v.id}>{v.name} ({v.status})</option>)}
            </select>
            <input className={field} placeholder="Title" value={pf.title} onChange={(e) => setP("title", e.target.value)} />
            <textarea className={area} rows={3} placeholder="Description" value={pf.description} onChange={(e) => setP("description", e.target.value)} />
            <input className={field} placeholder="Category" value={pf.category} onChange={(e) => setP("category", e.target.value)} />
            <label className={`${btn} inline-flex cursor-pointer items-center bg-surface-interactive text-fg ${uploading ? "opacity-40" : ""}`}>
              {uploading ? "Uploading…" : "Upload images"}
              <input type="file" accept="image/*" multiple hidden disabled={uploading} onChange={(e) => { void addImages(e.target.files); e.target.value = ""; }} />
            </label>
            <textarea className={area} rows={3} placeholder="Uploaded image keys appear here, one per line (up to 8). Delete a line to remove an image. First line is the cover." value={pf.images} onChange={(e) => setP("images", e.target.value)} />
            <div className="grid grid-cols-3 gap-2.5">
              <input className={field} inputMode="decimal" placeholder="Cost ₦" value={pf.cost} onChange={(e) => setP("cost", e.target.value)} />
              <input className={field} inputMode="decimal" placeholder="Price ₦" value={pf.price} onChange={(e) => setP("price", e.target.value)} />
              <input className={field} inputMode="numeric" placeholder="Stock" value={pf.stock} onChange={(e) => setP("stock", e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-[15px] text-fg"><input type="checkbox" checked={pf.active} onChange={(e) => setP("active", e.target.checked)} /> Active (visible and buyable)</label>
            <div className="flex gap-2">
              <button type="button" disabled={busy || !pf.vendor_id || pf.title.trim().length < 2 || !pf.price} onClick={() => void saveProduct()} className={`${btn} bg-[#6652D8] text-white`}>{busy ? "Saving…" : "Save product"}</button>
              <button type="button" onClick={() => setPf(blankProduct)} className={`${btn} bg-surface-interactive text-fg`}>Clear</button>
            </div>
          </div>
          <Footnote>Cost is for staff only and is never sent to customers.</Footnote>
        </>
      )}

      {canEconomy && optFor && (
        <>
          <div className="h-6" />
          <SectionLabel>{of.id ? "Edit Shishi offer" : "New Shishi offer"} · {optFor.title}</SectionLabel>
          <div className="ios-card space-y-2.5 p-4">
            <input className={field} placeholder="Label shown to customers" value={of.label} onChange={(e) => setO("label", e.target.value)} />
            <div className="grid grid-cols-2 gap-2.5">
              <input className={field} inputMode="numeric" placeholder="Shishi required" value={of.shishi} onChange={(e) => setO("shishi", e.target.value)} />
              <input className={field} inputMode="decimal" placeholder="Cash part ₦ (0 = all Shishi)" value={of.cash} onChange={(e) => setO("cash", e.target.value)} />
              <input className={field} inputMode="numeric" placeholder="Per-user limit (blank = none)" value={of.per_user} onChange={(e) => setO("per_user", e.target.value)} />
              <input className={field} inputMode="numeric" placeholder="Total Shishi budget" value={of.budget} onChange={(e) => setO("budget", e.target.value)} />
              <input className={field} type="datetime-local" value={of.starts} onChange={(e) => setO("starts", e.target.value)} />
              <input className={field} type="datetime-local" value={of.ends} onChange={(e) => setO("ends", e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-[15px] text-fg"><input type="checkbox" checked={of.active} onChange={(e) => setO("active", e.target.checked)} /> Active</label>
            <div className="flex gap-2">
              <button type="button" disabled={busy || of.label.trim().length < 2 || !of.shishi} onClick={() => void saveOption()} className={`${btn} bg-[#6652D8] text-white`}>{busy ? "Saving…" : "Save offer"}</button>
              <button type="button" onClick={() => { setOptFor(null); setOf(blankOption); }} className={`${btn} bg-surface-interactive text-fg`}>Close</button>
            </div>
          </div>
          <Footnote>There is no global Shishi-to-naira rate: each offer is its own funded policy. Offers only work while the economy switch is on. The cash part must be below the product price. Turn the economy on in Admin → Economy, and always set a total Shishi budget so the offer has a cap.</Footnote>
        </>
      )}
    </>
  );
}

export function VerifiedConsole() {
  const me = useStaff();
  const canOrders = me.can("orders.view");
  const canVendors = me.can("vendors.manage");
  const canEconomy = me.can("economy.configure");
  const tabs = [
    ...(canOrders ? [{ id: "orders", text: "Orders" }] : []),
    ...(canVendors || canEconomy ? [{ id: "products", text: "Products" }] : []),
    ...(canVendors ? [{ id: "vendors", text: "Vendors" }] : []),
  ];
  const { toast, show } = useToast();
  const [tab, setTab] = useState("");
  if (tabs.length === 0) notFound();
  const cur = tabs.some((t) => t.id === tab) ? tab : tabs[0].id;
  return (
    <SettingsPage title="Anaija Verified" backHref="/admin">
      {tabs.length > 1 && (
        <div role="tablist" className="mb-4 flex gap-2">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={cur === t.id} onClick={() => setTab(t.id)} className={`h-9 rounded-full px-4 text-[14px] font-bold ${cur === t.id ? "bg-fg text-bg" : "bg-surface-subtle text-fg"}`}>{t.text}</button>
          ))}
        </div>
      )}
      {cur === "orders" && <OrdersTab canManage={me.can("orders.manage")} show={show} />}
      {cur === "products" && <ProductsTab canVendors={canVendors} canEconomy={canEconomy} show={show} />}
      {cur === "vendors" && <VendorsTab show={show} />}
      {toast}
    </SettingsPage>
  );
}
