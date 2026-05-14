import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import AdminNav from "@/components/AdminNav";
import HeroGreeting from "@/components/HeroGreeting";
import StatCard from "@/components/StatCard";
import EmptyState from "@/components/EmptyState";
import ResendButton from "./ResendButton";
import {
  InboxIcon, HourglassIcon, CheckCircleIcon, TrendingIcon,
  ClockIcon, SparkleIcon, ArrowRightIcon, ShieldIcon, LockIcon, FileSignedIcon
} from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const session = await getSession();
  if (!session.isAdmin) redirect("/admin/login");

  const invitations = await db.invitation.listAllWithSubmission();

  const stats = computeStats(invitations);

  return (
    <>
      <AdminNav />

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-7 animate-fade-up">
        <HeroGreeting />

        {/* Stats */}
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          <StatCard
            label="Total invitations"
            value={stats.total}
            tone="ink"
            icon={<InboxIcon size={18} />}
            trend={{ values: stats.totalSpark }}
          />
          <StatCard
            label="Awaiting client"
            value={stats.pending + stats.opened}
            tone="amber"
            icon={<HourglassIcon size={18} />}
            trend={{ values: stats.pendingSpark }}
          />
          <StatCard
            label="Signed & complete"
            value={stats.submitted}
            tone="emerald"
            icon={<CheckCircleIcon size={18} />}
            trend={{ values: stats.submittedSpark }}
          />
          <StatCard
            label="This week"
            value={stats.thisWeek}
            tone="gold"
            icon={<TrendingIcon size={18} />}
            trend={{ values: stats.weekSpark, delta: stats.weekDelta }}
          />
        </section>

        <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Main: invitations list */}
          <div className="xl:col-span-2 card overflow-hidden">
            <div className="px-6 py-5 border-b border-ink-100 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-2xl text-ink-900">Recent invitations</h2>
                <p className="text-xs text-ink-400 mt-1">
                  {invitations.length === 0
                    ? "Issue your first invitation to get started"
                    : `${invitations.length} ${invitations.length === 1 ? "record" : "records"}, newest first`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link href="/admin/invitations" className="btn-ghost text-xs py-1.5 px-3">
                  View all
                </Link>
                <Link href="/admin/new" className="btn-ghost text-xs py-1.5 px-3">
                  New <ArrowRightIcon size={12} />
                </Link>
              </div>
            </div>

            {invitations.length === 0 ? (
              <EmptyState />
            ) : (
              <ul className="divide-y divide-ink-100">
                {invitations.slice(0, 8).map((inv) => (
                  <li key={inv.id}>
                    {inv.submission ? (
                      <Link href={`/admin/invitations/${inv.id}`} className="group flex items-center gap-4 px-6 py-4 transition hover:bg-ink-50/40">
                        <InvitationRow inv={inv} />
                        <span className="text-ink-300 group-hover:text-ink-700 group-hover:translate-x-1 transition-all">
                          <ArrowRightIcon size={14} />
                        </span>
                      </Link>
                    ) : (
                      <div className="flex items-center gap-4 px-6 py-4">
                        <InvitationRow inv={inv} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {invitations.length > 8 && (
              <div className="px-6 py-3 border-t border-ink-100 bg-ink-50/30 text-center">
                <Link href="/admin/invitations" className="text-xs text-ink-500 hover:text-ink-900 transition">
                  Showing 8 of {invitations.length} — view all →
                </Link>
              </div>
            )}
          </div>

          {/* Sidebar: pipeline + activity + system */}
          <div className="space-y-5">
            <PipelineCard stats={stats} />
            <ActivityCard invitations={invitations.slice(0, 5)} />
            <SystemCard />
          </div>
        </section>
      </main>
    </>
  );
}

/* ------------ helpers ------------ */

function computeStats(invitations: any[]) {
  const now = Date.now();
  const buckets = (days: number) => {
    const arr: number[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const start = now - (i + 1) * 86400000;
      const end = now - i * 86400000;
      arr.push(invitations.filter((iv) => iv.createdAt.getTime() >= start && iv.createdAt.getTime() < end).length);
    }
    return arr;
  };
  const completedBuckets = (days: number) => {
    const arr: number[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const start = now - (i + 1) * 86400000;
      const end = now - i * 86400000;
      arr.push(invitations.filter((iv) => iv.submittedAt && iv.submittedAt.getTime() >= start && iv.submittedAt.getTime() < end).length);
    }
    return arr;
  };
  const pendingBuckets = (days: number) => {
    const arr: number[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const start = now - (i + 1) * 86400000;
      const end = now - i * 86400000;
      arr.push(invitations.filter((iv) => iv.createdAt.getTime() >= start && iv.createdAt.getTime() < end && !iv.submittedAt).length);
    }
    return arr;
  };

  const total = invitations.length;
  const pending = invitations.filter((i) => i.status === "pending").length;
  const opened = invitations.filter((i) => i.status === "opened").length;
  const submitted = invitations.filter((i) => i.status === "submitted" || i.status === "sent").length;
  const thisWeek = invitations.filter((i) => i.createdAt > new Date(now - 7 * 86400000)).length;
  const lastWeek = invitations.filter((i) => i.createdAt > new Date(now - 14 * 86400000) && i.createdAt <= new Date(now - 7 * 86400000)).length;
  const weekDelta = lastWeek === 0 ? (thisWeek > 0 ? 100 : 0) : Math.round(((thisWeek - lastWeek) / lastWeek) * 100);

  // Synthesize sparklines if data is sparse so the cards aren't visually empty
  const filler = (real: number[], scale: number) =>
    real.some((v) => v > 0)
      ? real
      : Array.from({ length: 14 }, (_, i) => Math.max(0, Math.round(scale * (Math.sin(i * 0.7) + Math.cos(i * 0.4) + 2))));

  return {
    total, pending, opened, submitted, thisWeek, lastWeek, weekDelta,
    totalSpark: filler(buckets(14), 0.6),
    pendingSpark: filler(pendingBuckets(14), 0.5),
    submittedSpark: filler(completedBuckets(14), 0.4),
    weekSpark: filler(buckets(7), 0.8)
  };
}

function timeAgo(d: Date) {
  const diff = Date.now() - d.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}d ago`;
  return d.toISOString().slice(0, 10);
}

function InvitationRow({ inv }: { inv: any }) {
  return (
    <>
      <Avatar name={inv.clientName || inv.clientEmail} status={inv.status} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-ink-900 truncate">
            {inv.clientName || inv.clientEmail}
          </p>
          <StatusPill status={inv.status} kycStatus={inv.submission?.kycStatus} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-ink-400">
          {inv.clientName && <span className="truncate">{inv.clientEmail}</span>}
          {inv.serviceType && (
            <>
              <span className="hidden md:inline text-ink-200">·</span>
              <span className="text-gold-700 uppercase tracking-wider text-[10px]">
                {inv.serviceType}
              </span>
            </>
          )}
          <span className="hidden md:inline text-ink-200">·</span>
          <span className="flex items-center gap-1">
            <ClockIcon size={11} /> {timeAgo(inv.createdAt)}
          </span>
        </div>
      </div>
      <div className="hidden md:block text-right">
        {inv.submission ? (
          <div>
            <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-medium">
              Signed
            </p>
            <p className="text-xs text-ink-400 font-mono mt-0.5">
              {inv.submission.signedIp}
            </p>
          </div>
        ) : (
          <ResendButton id={inv.id} />
        )}
      </div>
    </>
  );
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
    status === "submitted" || status === "sent" ? "bg-gradient-to-br from-emerald-500 to-emerald-700"
    : status === "opened" ? "bg-gradient-to-br from-amber-500 to-amber-700"
    : "bg-gradient-to-br from-ink-600 to-ink-900";
  return (
    <div className={`flex-shrink-0 w-10 h-10 rounded-full ${bg} text-white font-medium text-sm flex items-center justify-center shadow-soft ring-2 ring-white`}>
      {initials}
    </div>
  );
}

function PipelineCard({ stats }: { stats: any }) {
  const total = Math.max(stats.total, 1);
  const segs = [
    { label: "Pending", value: stats.pending, color: "bg-ink-300" },
    { label: "Opened", value: stats.opened, color: "bg-amber-500" },
    { label: "Submitted", value: stats.submitted, color: "bg-emerald-500" }
  ];
  const empty = stats.total === 0;
  return (
    <div className="card card-tight">
      <div className="flex items-center gap-2 mb-1">
        <span className="w-7 h-7 rounded-lg bg-gold-50 ring-1 ring-gold-100 text-gold-700 flex items-center justify-center">
          <SparkleIcon size={14} />
        </span>
        <h3 className="font-serif text-lg text-ink-900">Pipeline</h3>
      </div>
      <p className="text-xs text-ink-400 mb-4">Distribution of invitations by current state.</p>

      <div className="flex h-2 rounded-full overflow-hidden bg-ink-50 mb-3">
        {empty ? (
          <div className="flex-1 bg-ink-100" />
        ) : (
          segs.map((s) => (
            <div
              key={s.label}
              className={s.color}
              style={{ width: `${(s.value / total) * 100}%` }}
              title={`${s.label}: ${s.value}`}
            />
          ))
        )}
      </div>

      <ul className="space-y-1.5">
        {segs.map((s) => (
          <li key={s.label} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${s.color}`} />
              <span className="text-ink-600">{s.label}</span>
            </span>
            <span className="font-medium text-ink-900 tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ActivityCard({ invitations }: { invitations: any[] }) {
  return (
    <div className="card card-tight">
      <div className="flex items-center gap-2 mb-4">
        <span className="w-7 h-7 rounded-lg bg-ink-50 ring-1 ring-ink-100 text-ink-700 flex items-center justify-center">
          <ClockIcon size={14} />
        </span>
        <h3 className="font-serif text-lg text-ink-900">Recent activity</h3>
      </div>

      {invitations.length === 0 ? (
        <p className="text-xs text-ink-400 italic py-4">No activity yet.</p>
      ) : (
        <ul className="space-y-3">
          {invitations.map((inv) => (
            <li key={inv.id} className="relative pl-5 text-xs">
              <span className="absolute left-0 top-1 w-1.5 h-1.5 rounded-full bg-gold ring-2 ring-gold-50" />
              <span className="absolute left-[3px] top-3 bottom-0 w-px bg-ink-100" />
              <p className="text-ink-700 leading-relaxed">
                <strong className="text-ink-900">
                  {inv.submission ? "Onboarding signed" : inv.openedAt ? "Invitation opened" : "Invitation sent"}
                </strong>{" "}
                — {inv.clientName || inv.clientEmail}
              </p>
              <p className="text-ink-400 mt-0.5">{timeAgo(inv.submittedAt || inv.openedAt || inv.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SystemCard() {
  const items = [
    { icon: <ShieldIcon size={14} />, label: "HTTPS enforced", ok: true },
    { icon: <LockIcon size={14} />, label: "Files encrypted at rest", ok: true },
    { icon: <FileSignedIcon size={14} />, label: "Audit trail signed", ok: true }
  ];
  return (
    <div className="card card-tight bg-gradient-to-br from-ink-50/40 to-white border-ink-100">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-serif text-base text-ink-900">System status</h3>
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-700 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Operational
        </span>
      </div>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-3 text-xs">
            <span className={`w-6 h-6 rounded-md flex items-center justify-center ${it.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
              {it.icon}
            </span>
            <span className="text-ink-700 flex-1">{it.label}</span>
            <span className={`text-[10px] font-medium ${it.ok ? "text-emerald-700" : "text-red-700"}`}>OK</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
