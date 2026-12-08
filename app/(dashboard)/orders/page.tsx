import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { OrdersView } from "@/components/orders/orders-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading orders…</div>}>
      <OrdersData />
    </Suspense>
  );
}

async function OrdersData() {
  const session = await requireSessionOrRedirect();
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <OrdersView />
    </DashboardHydrator>
  );
}
