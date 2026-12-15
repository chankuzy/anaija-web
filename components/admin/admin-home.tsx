"use client";

import Link from "next/link";
import { Group, SectionLabel, SettingsPage } from "@/components/settings/settings-kit";
import { useStaff } from "./staff-context";

const TILES = [
  { href: "/admin/economy", label: "Shishi economy", note: "Rules, pending rewards, adjustments", cap: "economy.view" },
  { href: "/admin/promotions", label: "Promotions", note: "Products, running promotions, cancellations", cap: "economy.view" },
  { href: "/admin/verified", label: "Anaija Verified", note: "Orders, products, vendors, Shishi offers", cap: "orders.view" },
  { href: "/admin/accounts", label: "Official accounts", note: "Anaija accounts and their admins", cap: "accounts.view" },
  { href: "/admin/communities", label: "Communities", note: "Platform-owned communities", cap: "communities.manage" },
  { href: "/admin/content", label: "Content studio", note: "Drafts, scheduling, publishing", cap: "content.write" },
  { href: "/admin/desks", label: "Course desks", note: "Verification queue", cap: "desks.view" },
  { href: "/admin/academic", label: "Academic data", note: "Units, programmes, provisioning", cap: "communities.manage" },
  { href: "/admin/staff", label: "Staff", note: "Roles and access", cap: "staff.manage" },
  { href: "/admin/audit", label: "Audit log", note: "Every sensitive action", cap: "audit.view" },
];

export function AdminHome() {
  const me = useStaff();
  async function signOut() {
    await fetch("/api/admin-auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    window.location.assign("/admin-login");
  }
  return (
    <SettingsPage title="Control room" backHref="/">
      <SectionLabel>Signed in as {me.role.replaceAll("_", " ")}</SectionLabel>
      <Group>
        {TILES.filter((t) => me.can(t.cap)).map((t) => (
          <Link key={t.href} href={t.href} className="block px-4 py-3">
            <p className="text-[15px] font-semibold text-fg">{t.label}</p>
            <p className="text-supporting text-muted">{t.note}</p>
          </Link>
        ))}
      </Group>
      <div className="h-6" />
      <button type="button" onClick={() => void signOut()} className="h-11 w-full rounded-full bg-surface-interactive text-[15px] font-bold text-danger">
        Sign out
      </button>
    </SettingsPage>
  );
}
