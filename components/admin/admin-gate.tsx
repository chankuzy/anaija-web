import { redirect } from "next/navigation";
import { callFunction } from "@/lib/server/upstream";
import { readAdminToken, readToken } from "@/lib/server/session";
import { StaffProvider, type StaffMe } from "./staff-context";

// Prefers the control-room session; falls back to the normal app session only while enforcement is off
// (the backend rejects it once require_admin_session is on). Anyone without a valid staff session goes to the login page.
export async function AdminGate({ children }: { children: React.ReactNode }) {
  const token = (await readAdminToken()) ?? (await readToken());
  if (!token) redirect("/admin-login");

  let res: Response;
  try {
    res = await callFunction("platform/me", { token });
  } catch (e) {
    console.error("[admin] platform/me unreachable", e);
    throw new Error("Platform service is unreachable.");
  }
  if (res.status === 401 || res.status === 403 || res.status === 404) redirect("/admin-login");
  if (!res.ok) {
    console.error(`[admin] platform/me answered ${res.status}`);
    throw new Error(`Platform service error (${res.status}).`);
  }

  const me = (await res.json()) as StaffMe;
  return (
    <StaffProvider me={me}>
      <div className="min-h-dvh bg-bg">{children}</div>
    </StaffProvider>
  );
}
