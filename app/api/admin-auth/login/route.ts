import { NextRequest, NextResponse } from "next/server";
import { callFunction, clientIp, sameOrigin } from "@/lib/server/upstream";
import { setAdminCookie } from "@/lib/server/session";

// The browser never sees the admin token: it is moved straight into an httpOnly cookie.
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  let up: Response;
  try {
    up = await callFunction("platform/admin/login", {
      method: "POST", body: await req.text(), contentType: "application/json", ip: clientIp(req),
    });
  } catch {
    return NextResponse.json({ message: "Network error. Please try again." }, { status: 502 });
  }
  const data = await up.json().catch(() => ({}));
  const headers = { "Cache-Control": "no-store" };
  if (up.ok && data.token) {
    const res = NextResponse.json({ role: data.role, expires_in: data.expires_in }, { headers });
    setAdminCookie(res, data.token);
    return res;
  }
  return NextResponse.json(data, { status: up.status, headers });
}
