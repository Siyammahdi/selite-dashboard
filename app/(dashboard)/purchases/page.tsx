import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { PurchasesView } from "@/components/purchases/purchases-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function PurchasesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading purchases…</div>}>
      <PurchasesData />
    </Suspense>
  );
}

async function PurchasesData() {
  const session = await requireSessionOrRedirect();
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <PurchasesView />
    </DashboardHydrator>
  );
}
