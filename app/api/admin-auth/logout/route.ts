import { NextRequest, NextResponse } from "next/server";
import { callFunction, sameOrigin } from "@/lib/server/upstream";
import { clearAdminCookie, readAdminToken } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  const token = await readAdminToken();
  if (token) await callFunction("platform/admin/logout", { method: "POST", body: "{}", contentType: "application/json", token }).catch(() => {});
  const res = NextResponse.json({ ok: true });
  clearAdminCookie(res);
  return res;
}
