import { createHmac, timingSafeEqual } from "node:crypto";

export const AUTH_COOKIE = "selite_dashboard_session";

/** "owner" = the single env-based admin account; any other value is a team_members.id. */
export type SessionPayload = { sub: string };

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET is not set in the environment.");
  return value;
}

function sign(data: string) {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

/** Signed, tamper-proof cookie value — no server-side session store needed. */
export function signSession(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function verifySession(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;

  const expected = sign(data);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (typeof payload?.sub !== "string") return null;
    return payload;
  } catch {
    return null;
  }
}
