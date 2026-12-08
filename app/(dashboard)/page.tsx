import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { OverviewView } from "@/components/overview/overview-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function OverviewPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading overview…</div>}>
      <OverviewData />
    </Suspense>
  );
}

async function OverviewData() {
  const session = await requireSessionOrRedirect();
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <OverviewView />
    </DashboardHydrator>
  );
}
