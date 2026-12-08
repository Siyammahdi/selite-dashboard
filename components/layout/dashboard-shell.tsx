import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Toaster } from "@/components/ui/toaster";
import type { Session } from "@/lib/auth";

export function DashboardShell({ session, children }: { session: Session; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-canvas">
      <Sidebar session={session} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar session={session} />
        <main className="animate-fade-up flex-1 px-4 py-4 md:px-4">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
