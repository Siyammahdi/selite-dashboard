import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getSession } from "@/lib/auth";

// Every page under this layout needs a fresh, request-time session read (cookies()) — there's
// no static shell worth prerendering for an authenticated admin dashboard, so this whole
// section blocks on the server instead of needing a Suspense boundary around the session read.
export const instant = false;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  // The proxy already redirects unauthenticated/unauthorized requests before this renders —
  // this is a defense-in-depth backstop, not the primary gate.
  if (!session) redirect("/login");

  return <DashboardShell session={session}>{children}</DashboardShell>;
}
