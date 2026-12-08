"use client";

import { useEffect } from "react";
import { hydrateDashboard } from "@/lib/stores/dashboard";
import type { DashboardState } from "@/lib/types";

export function DashboardHydrator({ state, children }: { state: DashboardState; children: React.ReactNode }) {
  useEffect(() => {
    hydrateDashboard(state);
  }, [state]);

  return <>{children}</>;
}
