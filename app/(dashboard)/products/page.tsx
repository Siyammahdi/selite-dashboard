import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { ProductsView } from "@/components/products/products-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading products…</div>}>
      <ProductsData />
    </Suspense>
  );
}

async function ProductsData() {
  const session = await requireSessionOrRedirect();
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <ProductsView />
    </DashboardHydrator>
  );
}
