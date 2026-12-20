import { request } from "./client";
import type { AuthUser } from "./types";

export const authApi = {
  // Google token from Google Identity Services ("id" = ID token, "access" = popup access token). The server route
  // stores the Anaija token in a cookie.
  socialLogin: (token: string, kind: "id" | "access" = "id") =>
    request<{ is_new_user: boolean; user: AuthUser }>("/api/auth/social", "POST", {
      body: { provider: "google", token, ...(kind === "access" ? { kind } : {}) },
    }),

  // Email OTP: one code, one flow for sign in and join. The server route stores the Anaija token in a cookie.
  requestEmailOtp: (email: string) =>
    request<{ message: string; expires_in: number }>("/api/auth/otp/request", "POST", { body: { email } }),
  verifyEmailOtp: (email: string, code: string) =>
    request<{ is_new_user: boolean; user: AuthUser }>("/api/auth/otp/verify", "POST", { body: { email, code } }),

  session: async () =>
    (await request<{ user: AuthUser | null }>("/api/auth/session", "GET")).user,

  logout: () => request<{ ok: true }>("/api/auth/logout", "POST", { body: {} }),
};
