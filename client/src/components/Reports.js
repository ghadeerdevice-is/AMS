import { Navigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { useUserStore, useAccountRecords, getOwnReports, Badge, LinkButton, EmptyState, PageContainer, PageHeader, cn } from "./Shared.js";

function ReportsPage() {
  const user = useUserStore(s => s.user);
  const serverReports = useAccountRecords(s => s.reports);

  if (!user) return <Navigate to="/login?returnTo=%2Freports" replace />;

  const reports = [...serverReports, ...getOwnReports(user.sub)].filter((r, i, a) => r.ownerSub === user.sub && a.findIndex(x => x.id === r.id) === i);

  return <PageContainer className="py-4 sm:py-6">
      <PageHeader title="My Reports" subtitle="Track and review your lost & found reports" actions={<LinkButton to="/lost-and-found" size="sm"><Plus className="h-3.5 w-3.5" /> New report</LinkButton>} />

      {reports.length === 0 ? <EmptyState title="No reports yet" description="Your lost and found reports will appear here." className="mt-4" /> : <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {reports.map(r => <article key={r.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <span className={cn('rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide', r.kind === 'lost' ? 'kind-lost' : 'kind-found')}>
                  {r.kind}
                </span>
                <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-medium text-on-primary">{r.status}</span>
              </div>
              <h2 className="mt-2 truncate text-[13.5px] font-semibold text-ink">{r.itemName}</h2>
              <p className="mt-1 line-clamp-2 break-words text-[12px] leading-snug text-secondary">{r.description}</p>
              <p className="mt-3 text-[11px] text-muted">{r.category} · {r.date} · {r.location}</p>
            </article>)}
        </div>}
    </PageContainer>;
}
export { ReportsPage };
export default ReportsPage;
