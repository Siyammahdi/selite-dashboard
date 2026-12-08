import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { FinanceView } from "@/components/finance/finance-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function FinancePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading finance…</div>}>
      <FinanceData />
    </Suspense>
  );
}

async function FinanceData() {
  const session = await requireSessionOrRedirect();
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <FinanceView />
    </DashboardHydrator>
  );
}
