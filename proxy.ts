import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { AUTH_COOKIE, verifySession } from "@/lib/session";
import { ACCESS_MODULES, type AccessModule } from "@/lib/types";

/** Which module a dashboard route needs. Routes not listed here (the overview page) are open to
 * any active, logged-in user regardless of their specific module list. */
const MODULE_BY_PATH: Record<string, AccessModule> = {
  "/orders": "orders",
  "/products": "products",
  "/finance": "finance",
  "/purchases": "purchases",
  "/notes": "notes",
  "/subscribers": "subscribers",
};

function normalizeAccess(value: unknown): AccessModule[] {
  const isModule = (v: unknown): v is AccessModule => (ACCESS_MODULES as readonly string[]).includes(v as string);
  return Array.isArray(value) ? value.filter(isModule) : [];
}

function redirectTo(request: NextRequest, path: string, withNext = false) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = "";
  if (withNext) url.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/login";
  // Note: only static files under /products (e.g. /products/100-0.webp) are public —
  // the /products *route* (no file extension) is the admin page and must stay gated.
  const isPublicAsset =
    pathname.startsWith("/icons") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    /\.[a-z0-9]+$/i.test(pathname);

  if (isPublicAsset) return NextResponse.next();

  const payload = verifySession(request.cookies.get(AUTH_COOKIE)?.value);
  if (!payload) {
    if (isLogin) return NextResponse.next();
    return redirectTo(request, "/login", true);
  }

  const isOwner = payload.sub === "owner";
  let access: AccessModule[] = [];

  if (!isOwner) {
    const [member] = await db.select().from(schema.teamMembers).where(eq(schema.teamMembers.id, payload.sub));
    if (!member || !member.active) {
      const res = redirectTo(request, "/login", true);
      res.cookies.delete(AUTH_COOKIE);
      return res;
    }
    access = normalizeAccess(member.access);
  }

  if (isLogin) return redirectTo(request, "/");

  // Roles & Permissions management is owner-only, even for a team member with every module checked.
  if (pathname === "/roles" || pathname.startsWith("/roles/")) {
    if (!isOwner) return redirectTo(request, "/");
    return NextResponse.next();
  }

  if (!isOwner) {
    const requiredModule = Object.entries(MODULE_BY_PATH).find(
      ([path]) => pathname === path || pathname.startsWith(`${path}/`),
    )?.[1];
    if (requiredModule && !access.includes(requiredModule)) return redirectTo(request, "/");
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
