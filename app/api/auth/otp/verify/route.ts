import { NextRequest, NextResponse } from "next/server";
import { callFunction, clientIp, sameOrigin } from "@/lib/server/upstream";
import { setTokenCookie } from "@/lib/server/session";

const REF_COOKIE = "anaija_ref";
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Forbidden." }, { status: 403 });

  let input: { email?: unknown; code?: unknown };
  try {
    input = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid request." }, { status: 422 });
  }
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const code = typeof input.code === "string" ? input.code : "";
  if (email.length > 254 || !EMAIL.test(email) || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ message: "Invalid request." }, { status: 422 });
  }

  // Invite code from the /r/<code> landing. The backend only attaches it to a brand-new account.
  const rawRef = req.cookies.get(REF_COOKIE)?.value ?? "";
  const ref = /^[A-Z0-9]{4,16}$/.test(rawRef) ? rawRef : undefined;

  let up: Response;
  try {
    up = await callFunction("otp-verify", {
      method: "POST",
      body: JSON.stringify({ email, code, ...(ref ? { ref } : {}) }),
      contentType: "application/json",
      ip: clientIp(req),
    });
  } catch {
    return NextResponse.json({ message: "Network error. Please try again." }, { status: 502 });
  }

  const data = (await up.json().catch(() => null)) as { token?: string; message?: string; [k: string]: unknown } | null;
  if (!up.ok || !data?.token) {
    return NextResponse.json(data ?? { message: "Something went wrong." }, { status: up.ok ? 502 : up.status });
  }

  // The token goes into the httpOnly cookie and never reaches client JS.
  const { token, ...rest } = data;
  const res = NextResponse.json(rest);
  setTokenCookie(res, token);
  if (rawRef) res.cookies.set(REF_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
