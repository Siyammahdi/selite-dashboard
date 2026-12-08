"use client";

import { useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import { Toggle } from "@/components/ui/toggle";
import { ToolbarActions } from "@/components/ui/toolbar-actions";
import { TrashIcon } from "@/components/ui/icons";
import { downloadCsv } from "@/lib/export";
import { paginate } from "@/lib/metrics";
import { deleteSubscriber, setSubscriberActive, useDashboard } from "@/lib/stores/dashboard";
import { pushToast } from "@/lib/stores/ui";

const PAGE_SIZE = 10;

function formatSubscribedDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function SubscribersView() {
  const { subscribers } = useDashboard();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? subscribers.filter((s) => s.email.toLowerCase().includes(q)) : subscribers;
    return [...list].sort((a, b) => b.subscribedAt.localeCompare(a.subscribedAt));
  }, [subscribers, query]);

  const paged = paginate(filtered, page, PAGE_SIZE);
  const activeCount = subscribers.filter((s) => s.active).length;

  function handleDelete(email: string) {
    if (!window.confirm(`Remove “${email}” from the subscriber list?`)) return;
    deleteSubscriber(email);
    pushToast("Subscriber removed", "info");
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader title="Subscriber" />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink/60">
            {subscribers.length} subscriber{subscribers.length === 1 ? "" : "s"} · {activeCount} active · collected
            from the storefront newsletter signup
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <SearchField
              value={query}
              onChange={(value) => {
                setQuery(value);
                setPage(1);
              }}
              placeholder="Search by email…"
            />
            <ToolbarActions
              onExport={() => {
                downloadCsv(
                  "selite-subscribers.csv",
                  filtered.map((s) => ({ email: s.email, subscribedAt: s.subscribedAt, active: s.active })),
                );
                pushToast(`Exported ${filtered.length} subscribers`);
              }}
            />
          </div>
        </div>

        {paged.items.length === 0 ? (
          <EmptyState
            title={query ? "No subscribers match your search" : "No subscribers yet"}
            description="Emails collected from the storefront's newsletter signup form will show up here."
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-stone bg-white">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="bg-[#ecece4] text-left text-forest">
                    <th className="px-4 py-3 font-normal">Email</th>
                    <th className="px-4 py-3 font-normal">Subscribed</th>
                    <th className="px-4 py-3 font-normal">Status</th>
                    <th className="px-4 py-3 font-normal">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.items.map((sub) => (
                    <tr key={sub.email} className="border-t border-stone transition hover:bg-snow/80">
                      <td className="px-4 py-3 font-semibold text-ink">{sub.email}</td>
                      <td className="px-4 py-3 text-ink/70">{formatSubscribedDate(sub.subscribedAt)}</td>
                      <td className="px-4 py-3">
                        <Toggle
                          checked={sub.active}
                          label={`Toggle ${sub.email}`}
                          onChange={(next) => {
                            setSubscriberActive(sub.email, next);
                            pushToast(next ? "Subscriber activated" : "Subscriber deactivated", "info");
                          }}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleDelete(sub.email)}
                          aria-label={`Remove ${sub.email}`}
                          className="flex size-7 items-center justify-center rounded text-ink/60 transition hover:bg-[#f9e4ea] hover:text-[#d00036]"
                        >
                          <TrashIcon className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={paged.page}
              totalPages={paged.totalPages}
              onChange={setPage}
              helper={`${paged.total} subscriber${paged.total === 1 ? "" : "s"}`}
            />
          </>
        )}
      </section>
    </div>
  );
}
