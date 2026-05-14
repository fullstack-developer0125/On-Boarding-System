import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import AdminNav from "@/components/AdminNav";
import ResendButton from "@/app/admin/ResendButton";
import DeleteButton from "@/app/admin/DeleteButton";
import { ArrowRightIcon, ClockIcon, InboxIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function AllInvitations({
  searchParams
}: {
  searchParams: { q?: string; status?: string };
}) {
  const session = await getSession();
  if (!session.isAdmin) redirect("/admin/login");

  const all = await db.invitation.listAllWithSubmission();

  const q = searchParams.q?.trim().toLowerCase() || "";
  const statusFilter = searchParams.status || "";

  const filtered = all.filter((inv) => {
    const matchesQ =
      !q ||
      inv.clientEmail.toLowerCase().includes(q) ||
      (inv.clientName || "").toLowerCase().includes(q) ||
      (inv.serviceType || "").toLowerCase().includes(q) ||
      (inv.internalRef || "").toLowerCase().includes(q);
    const matchesStatus = !statusFilter || inv.status === statusFilter;
    return matchesQ && matchesStatus;
  });

  const counts = {
    all: all.length,
    pending: all.filter((i) => i.status === "pending").length,
    opened: all.filter((i) => i.status === "opened").length,
    submitted: all.filter((i) => i.status === "submitted" || i.status === "sent").length
  };

  return (
    <>
      <AdminNav />
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-6 animate-fade-up">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/admin" className="btn-link text-xs">← Dashboard</Link>
            <h1 className="font-serif text-3xl text-ink-900 mt-3">All invitations</h1>
            <p className="text-sm text-ink-500 mt-1">
              {all.length} total · {counts.submitted} signed
            </p>
          </div>
          <Link href="/admin/new" className="btn-primary">
            New invitation <ArrowRightIcon size={14} />
          </Link>
        </div>

        {/* Filters */}
        <form method="GET" className="flex flex-wrap gap-3">
          <input
            name="q"
            defaultValue={searchParams.q || ""}
            placeholder="Search email, name, service, ref…"
            className="flex-1 min-w-[220px] max-w-xs"
          />
          <select name="status" defaultValue={statusFilter} className="w-40">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="opened">Opened</option>
            <option value="submitted">Submitted</option>
            <option value="sent">Sent (complete)</option>
          </select>
          <button type="submit" className="btn-ghost">Filter</button>
          {(q || statusFilter) && (
            <Link href="/admin/invitations" className="btn-ghost">Clear</Link>
          )}
        </form>

        {/* Status tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { label: `All (${counts.all})`, value: "" },
            { label: `Pending (${counts.pending})`, value: "pending" },
            { label: `Opened (${counts.opened})`, value: "opened" },
            { label: `Complete (${counts.submitted})`, value: "submitted" }
          ].map((tab) => (
            <Link
              key={tab.value}
              href={`/admin/invitations${tab.value ? `?status=${tab.value}` : ""}${q ? `${tab.value ? "&" : "?"}q=${encodeURIComponent(q)}` : ""}`}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                statusFilter === tab.value
                  ? "bg-ink text-white"
                  : "bg-white border border-ink-100 text-ink-600 hover:border-ink-300"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-6">
              <div className="w-12 h-12 rounded-full bg-ink-50 flex items-center justify-center text-ink-300 mb-4">
                <InboxIcon size={20} />
              </div>
              <p className="font-serif text-xl text-ink-400 italic">No invitations match your filters</p>
              {(q || statusFilter) && (
                <Link href="/admin/invitations" className="mt-4 btn-ghost text-xs">Clear filters</Link>
              )}
            </div>
          ) : (
            <table className="table-modern w-full">
              <thead>
                <tr>
                  <th>Client</th>
                  <th className="hidden md:table-cell">Service / ref</th>
                  <th className="hidden sm:table-cell">Status</th>
                  <th className="hidden lg:table-cell">Created</th>
                  <th className="hidden lg:table-cell">Signed</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={inv.clientName || inv.clientEmail} status={inv.status} />
                        <div className="min-w-0">
                          <p className="font-medium text-ink-900 truncate">
                            {inv.clientName || inv.clientEmail}
                          </p>
                          {inv.clientName && (
                            <p className="text-xs text-ink-400 truncate">{inv.clientEmail}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="hidden md:table-cell">
                      <div className="flex flex-col gap-0.5">
                        {inv.serviceType && (
                          <span className="text-[10px] uppercase tracking-wider text-gold-700 font-medium">
                            {inv.serviceType}
                          </span>
                        )}
                        {inv.internalRef && (
                          <span className="text-xs text-ink-400 font-mono">{inv.internalRef}</span>
                        )}
                        {!inv.serviceType && !inv.internalRef && (
                          <span className="text-xs text-ink-300">—</span>
                        )}
                      </div>
                    </td>
                    <td className="hidden sm:table-cell">
                      <StatusPill status={inv.status} kycStatus={inv.submission?.kycStatus} />
                    </td>
                    <td className="hidden lg:table-cell">
                      <span className="flex items-center gap-1.5 text-xs text-ink-500">
                        <ClockIcon size={11} />
                        {fmt(inv.createdAt)}
                      </span>
                    </td>
                    <td className="hidden lg:table-cell">
                      {inv.submission ? (
                        <span className="text-xs text-emerald-700 font-medium">
                          {fmt(inv.submission.signedAt)}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-300">—</span>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-3">
                        {inv.submission ? (
                          <Link
                            href={`/admin/invitations/${inv.id}`}
                            className="btn-ghost text-xs py-1.5 px-3"
                          >
                            View <ArrowRightIcon size={12} />
                          </Link>
                        ) : (
                          <ResendButton id={inv.id} />
                        )}
                        <DeleteButton id={inv.id} label={inv.clientName || inv.clientEmail} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {filtered.length > 0 && (
            <div className="px-6 py-3 border-t border-ink-100 bg-ink-50/30 text-xs text-ink-500">
              Showing {filtered.length} of {all.length} invitations
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function fmt(d: Date) {
  return d.toISOString().slice(0, 10);
}

function StatusPill({ status, kycStatus }: { status: string; kycStatus?: string }) {
  const kycMap: Record<string, { c: string; dot: string; label: string }> = {
    in_review: { c: "bg-blue-50 text-blue-700 ring-blue-200", dot: "bg-blue-500", label: "Needs re-review" },
    missing_docs: { c: "bg-amber-50 text-amber-800 ring-amber-300", dot: "bg-amber-600", label: "Awaiting docs" },
    rejected: { c: "bg-red-50 text-red-700 ring-red-200", dot: "bg-red-500", label: "KYC rejected" },
    approved: { c: "bg-emerald-50 text-emerald-700 ring-emerald-300", dot: "bg-emerald-600", label: "KYC approved" }
  };
  const statusMap: Record<string, { c: string; dot: string; label: string }> = {
    pending: { c: "bg-ink-50 text-ink-600 ring-ink-200", dot: "bg-ink-400", label: "Pending" },
    opened: { c: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500", label: "Opened" },
    submitted: { c: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500", label: "Submitted" },
    sent: { c: "bg-emerald-50 text-emerald-700 ring-emerald-300", dot: "bg-emerald-600", label: "Complete" }
  };
  const m = (kycStatus && kycMap[kycStatus]) || statusMap[status] || statusMap.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ring-1 ring-inset ${m.c}`}>
      <span className={`w-1 h-1 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

function Avatar({ name, status }: { name: string; status: string }) {
  const initials = name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("") || "?";
  const bg =
    status === "submitted" || status === "sent"
      ? "bg-gradient-to-br from-emerald-500 to-emerald-700"
      : status === "opened"
        ? "bg-gradient-to-br from-amber-500 to-amber-700"
        : "bg-gradient-to-br from-ink-600 to-ink-900";
  return (
    <div className={`flex-shrink-0 w-8 h-8 rounded-full ${bg} text-white font-medium text-xs flex items-center justify-center ring-2 ring-white`}>
      {initials}
    </div>
  );
}
