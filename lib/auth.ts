import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { ACCESS_MODULES, type AccessModule } from "@/lib/types";
import { AUTH_COOKIE, verifySession } from "@/lib/session";

export { AUTH_COOKIE } from "@/lib/session";

export type Session =
  | { isOwner: true; name: string; email: string }
  | { isOwner: false; memberId: string; name: string; email: string; access: AccessModule[] };

function isValidAdmin(email: string, password: string) {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return false;
  return email.trim().toLowerCase() === adminEmail.trim().toLowerCase() && password === adminPassword;
}

/** Checks the env-based owner account first, then active team members (bcrypt-hashed password
 * in the DB). Returns the signed-session subject on success, or null on any failure. */
export async function verifyLogin(email: string, password: string): Promise<string | null> {
  if (isValidAdmin(email, password)) return "owner";

  const [member] = await db
    .select()
    .from(schema.teamMembers)
    .where(eq(schema.teamMembers.email, email.trim().toLowerCase()));
  if (!member || !member.active) return null;

  const valid = await bcrypt.compare(password, member.passwordHash);
  return valid ? member.id : null;
}

function normalizeAccess(value: unknown): AccessModule[] {
  const isModule = (v: unknown): v is AccessModule => (ACCESS_MODULES as readonly string[]).includes(v as string);
  return Array.isArray(value) ? value.filter(isModule) : [];
}

/** Reads and verifies the session cookie, re-fetching the team member from the DB each time so a
 * deactivated account or a revoked access list takes effect immediately — not just at next login. */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const payload = verifySession(jar.get(AUTH_COOKIE)?.value);
  if (!payload) return null;

  if (payload.sub === "owner") {
    return { isOwner: true, name: "Admin", email: process.env.ADMIN_EMAIL ?? "" };
  }

  const [member] = await db.select().from(schema.teamMembers).where(eq(schema.teamMembers.id, payload.sub));
  if (!member || !member.active) return null;

  return {
    isOwner: false,
    memberId: member.id,
    name: member.name,
    email: member.email,
    access: normalizeAccess(member.access),
  };
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated");
  return session;
}

/** For dashboard pages: the proxy already redirects unauthenticated requests before this
 * renders, so a null session here just means defense-in-depth kicking in. */
export async function requireSessionOrRedirect(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireAccess(module: AccessModule): Promise<Session> {
  const session = await requireSession();
  if (!session.isOwner && !session.access.includes(module)) {
    throw new Error(`You don't have access to ${module}.`);
  }
  return session;
}

export async function requireOwner(): Promise<Session> {
  const session = await requireSession();
  if (!session.isOwner) throw new Error("Only the owner account can do this.");
  return session;
}
