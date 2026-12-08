import { Suspense } from "react";
import { DashboardHydrator } from "@/components/dashboard/dashboard-hydrator";
import { NotesView } from "@/components/notes/notes-view";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getDashboardState } from "@/lib/db/queries";

export default function NotesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink/60">Loading notes…</div>}>
      <NotesData />
    </Suspense>
  );
}

async function NotesData() {
  const session = await requireSessionOrRedirect();
  const state = await getDashboardState(session);
  return (
    <DashboardHydrator state={state}>
      <NotesView />
    </DashboardHydrator>
  );
}
