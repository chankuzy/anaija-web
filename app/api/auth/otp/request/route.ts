import { NextRequest, NextResponse } from "next/server";
import { callFunction, clientIp, sameOrigin } from "@/lib/server/upstream";

const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Forbidden." }, { status: 403 });

  let input: { email?: unknown };
  try {
    input = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid request." }, { status: 422 });
  }
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL.test(email)) {
    return NextResponse.json({ message: "Please enter a valid email address." }, { status: 422 });
  }

  let up: Response;
  try {
    up = await callFunction("otp-request", {
      method: "POST",
      body: JSON.stringify({ email }),
      contentType: "application/json",
      ip: clientIp(req),
    });
  } catch {
    return NextResponse.json({ message: "Network error. Please try again." }, { status: 502 });
  }
  const data = await up.json().catch(() => null);
  return NextResponse.json(data ?? { message: "Something went wrong." }, { status: up.ok ? 200 : up.status });
}
