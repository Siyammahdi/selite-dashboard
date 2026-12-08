import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { SubscribersView } from "@/components/subscribers/subscribers-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function SubscribersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading subscribers…</div>}>
      <SubscribersData />
    </Suspense>
  );
}

async function SubscribersData() {
  const session = await requireSessionOrRedirect();
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <SubscribersView />
    </DashboardHydrator>
  );
}
