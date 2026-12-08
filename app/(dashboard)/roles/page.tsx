import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { RolesView } from "@/components/roles/roles-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function RolesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading roles…</div>}>
      <RolesData />
    </Suspense>
  );
}

async function RolesData() {
  const session = await requireSessionOrRedirect();
  // The proxy already keeps non-owners off this route — this is a defense-in-depth backstop.
  if (!session.isOwner) redirect("/");
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <RolesView />
    </DashboardHydrator>
  );
}
