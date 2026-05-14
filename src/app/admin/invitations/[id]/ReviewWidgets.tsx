"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type FileRow = {
  id: string;
  category: string;
  originalName: string;
  storedPath: string;
  size: number;
  mimeType: string;
  reviewStatus: string;
  rejectionReason: string | null;
};

const CAT_LABELS: Record<string, string> = {
  passport: "Passport",
  bank_ref: "Bank reference letter",
  utility_bill: "Utility bill / Proof of address",
  id_card: "Emirates ID / National ID",
  poa: "Power of Attorney",
  trade_license: "Trade license / Certificate of Registration & MoA",
  partnership_deed: "Partnership deed",
  shareholders_list: "Shareholders list",
  directors_proof: "Directors' domicile proof"
};

export function FileReviewList({ files }: { files: FileRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const review = async (fileId: string, action: "approve" | "reject", rsn?: string) => {
    setBusy(fileId);
    try {
      const res = await fetch(`/api/admin/file-review/${fileId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: rsn || "" })
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        alert(`Review failed: ${j.error || res.status}`);
        setBusy(null);
        return;
      }
      setRejectingId(null);
      setReason("");
      router.refresh();
    } catch (e: any) {
      alert(`Review failed: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  if (files.length === 0) {
    return <p className="text-sm text-ink-400 py-4">No documents uploaded by the client.</p>;
  }

  return (
    <ul className="divide-y divide-ink-100">
      {files.map((f) => {
        const status = f.reviewStatus || "pending";
        return (
          <li key={f.id} className="py-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-ink-900">{CAT_LABELS[f.category] || f.category}</span>
                  <StatusBadge status={status} />
                </div>
                <p className="text-sm text-ink-700 mt-1">{f.originalName}</p>
                <p className="text-xs text-ink-400">{(f.size / 1024).toFixed(1)} KB · {f.mimeType}</p>
                {status === "rejected" && f.rejectionReason && (
                  <p className="text-xs text-red-700 mt-2 italic">Rejected: {f.rejectionReason}</p>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <a
                  className="btn-ghost text-xs py-1.5 px-3"
                  href={`/api/admin/files/${encodeURIComponent(f.storedPath)}?name=${encodeURIComponent(f.originalName)}`}
                  target="_blank"
                  rel="noopener"
                >
                  View →
                </a>
                {status !== "approved" && (
                  <button
                    onClick={() => review(f.id, "approve")}
                    disabled={busy === f.id}
                    className="text-xs px-3 py-1.5 rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    {busy === f.id ? "…" : "Approve"}
                  </button>
                )}
                {status !== "rejected" && rejectingId !== f.id && (
                  <button
                    onClick={() => { setRejectingId(f.id); setReason(""); }}
                    disabled={busy === f.id}
                    className="text-xs px-3 py-1.5 rounded border border-red-300 text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                )}
              </div>
            </div>
            {rejectingId === f.id && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                <label className="text-xs font-medium text-red-800">Rejection reason (will be shown to client)</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  className="w-full mt-1 text-sm border border-red-200 rounded px-2 py-1"
                  placeholder="e.g. unclear picture; expired document; wrong file uploaded…"
                />
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={() => review(f.id, "reject", reason)}
                    disabled={!reason.trim() || busy === f.id}
                    className="text-xs px-3 py-1.5 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {busy === f.id ? "Saving…" : "Confirm rejection"}
                  </button>
                  <button
                    onClick={() => { setRejectingId(null); setReason(""); }}
                    className="text-xs px-3 py-1.5 rounded border border-ink-200 text-ink-600 hover:bg-ink-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function KycActions({ invitationId, currentStatus }: { invitationId: string; currentStatus: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [needNotes, setNeedNotes] = useState<null | "rejected" | "missing_docs">(null);
  const [notes, setNotes] = useState("");

  const set = async (status: string, n?: string) => {
    startTransition(async () => {
      const res = await fetch(`/api/admin/submissions/${invitationId}/kyc`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notes: n || "" })
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        alert(`Update failed: ${j.error || res.status}`);
        return;
      }
      setNeedNotes(null);
      setNotes("");
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {currentStatus === "submitted" && (
          <button
            onClick={() => set("in_review")}
            disabled={pending}
            className="px-4 py-2 rounded bg-ink text-white text-sm font-medium hover:bg-ink-900 disabled:opacity-50"
          >
            Start review
          </button>
        )}
        <button
          onClick={() => set("approved")}
          disabled={pending || currentStatus === "approved"}
          className="px-4 py-2 rounded bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
        >
          {currentStatus === "approved" ? "✓ KYC Approved" : "Approve KYC"}
        </button>
        <button
          onClick={() => setNeedNotes("rejected")}
          disabled={pending || currentStatus === "rejected"}
          className="px-4 py-2 rounded border border-red-400 text-red-700 text-sm font-medium hover:bg-red-50 disabled:opacity-50"
        >
          Reject KYC
        </button>
        <button
          onClick={() => setNeedNotes("missing_docs")}
          disabled={pending}
          className="px-4 py-2 rounded border border-amber-400 text-amber-700 text-sm font-medium hover:bg-amber-50 disabled:opacity-50"
        >
          Request missing documents
        </button>
      </div>
      {needNotes && (
        <div className={`p-3 rounded-lg border ${needNotes === "rejected" ? "bg-red-50 border-red-200" : "bg-amber-50 border-amber-200"}`}>
          <label className="text-xs font-medium">
            {needNotes === "rejected" ? "Rejection reason" : "What documents are missing?"}
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full mt-1 text-sm border rounded px-2 py-1"
            placeholder="This message will be saved with the review."
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => set(needNotes, notes)}
              disabled={!notes.trim() || pending}
              className="text-xs px-3 py-1.5 rounded bg-ink text-white hover:bg-ink-900 disabled:opacity-50"
            >
              {pending ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => { setNeedNotes(null); setNotes(""); }}
              className="text-xs px-3 py-1.5 rounded border border-ink-200 text-ink-600 hover:bg-ink-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function RiskRatingWidget({ invitationId, current, currentRationale }: { invitationId: string; current: string | null; currentRationale: string | null }) {
  const router = useRouter();
  const [rating, setRating] = useState(current || "");
  const [rationale, setRationale] = useState(currentRationale || "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!rating || !rationale.trim()) {
      alert("Please select a risk rating and provide a rationale.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/submissions/${invitationId}/risk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, rationale })
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        alert(`Save failed: ${j.error || res.status}`);
        setBusy(false);
        return;
      }
      router.refresh();
    } catch (e: any) {
      alert(`Save failed: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {[
          { v: "low", label: "Low", c: "border-emerald-300 text-emerald-700 bg-emerald-50" },
          { v: "medium", label: "Medium", c: "border-amber-300 text-amber-700 bg-amber-50" },
          { v: "high", label: "High", c: "border-red-300 text-red-700 bg-red-50" }
        ].map((opt) => (
          <button
            key={opt.v}
            onClick={() => setRating(opt.v)}
            className={`flex-1 px-4 py-2 rounded border-2 text-sm font-medium transition ${
              rating === opt.v ? opt.c : "border-ink-100 text-ink-600 hover:border-ink-300 bg-white"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div>
        <label className="text-xs uppercase tracking-wider text-ink-500 font-medium">Rationale</label>
        <textarea
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          rows={3}
          placeholder="Why this rating? E.g. UAE-resident salaried individual, no PEP, low-value matter → low risk."
          className="w-full mt-1 text-sm border border-ink-200 rounded px-3 py-2"
        />
      </div>
      <button
        onClick={save}
        disabled={busy}
        className="px-4 py-2 rounded border border-ink-300 text-ink-800 text-sm font-medium hover:bg-ink-50 disabled:opacity-50"
      >
        {busy ? "Saving…" : "Save risk rating"}
      </button>
    </div>
  );
}

export function ScreeningWidget({ invitationId, currentResult }: { invitationId: string; currentResult: any | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any | null>(currentResult);

  const run = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/submissions/${invitationId}/screen`, { method: "POST" });
      const j = await res.json();
      if (!res.ok) {
        alert(`Screening failed: ${j.error || res.status}`);
        setBusy(false);
        return;
      }
      setResult({ ...j.result, runAt: new Date().toISOString() });
      router.refresh();
    } catch (e: any) {
      alert(`Screening failed: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-600">
          {result
            ? `Last run: ${result.runAt ? new Date(result.runAt).toLocaleString() : "—"}`
            : "No screening run yet. Click Run screening to check this client's name against sanctions, PEP, and adverse-media lists."}
        </p>
        <button
          onClick={run}
          disabled={busy}
          className="px-4 py-2 rounded bg-ink text-white text-sm font-medium hover:bg-ink-900 disabled:opacity-50"
        >
          {busy ? "Running…" : "Run screening"}
        </button>
      </div>
      {result && (
        <div className={`p-4 rounded-lg border ${result.hasHits ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200"}`}>
          <div className={`text-sm font-semibold ${result.hasHits ? "text-red-800" : "text-emerald-800"}`}>
            {result.hasHits ? "⚠ Potential matches found" : "✓ No matches"}
          </div>
          <p className="text-xs text-ink-600 mt-1">Query: <code className="bg-white px-1 rounded">{result.query}</code></p>
          {result.matches && result.matches.length > 0 && (
            <ul className="mt-3 space-y-2 text-xs">
              {result.matches.slice(0, 5).map((m: any, i: number) => (
                <li key={i} className="bg-white p-2 rounded border border-ink-100">
                  <strong className="text-ink-900">{m.caption}</strong>
                  <span className="text-ink-500"> · score {(m.score * 100).toFixed(0)}%</span>
                  {m.topics?.length > 0 && <span className="text-ink-500"> · [{m.topics.join(", ")}]</span>}
                  {m.datasets?.length > 0 && <div className="text-ink-400 mt-0.5">{m.datasets.slice(0, 3).join(", ")}</div>}
                </li>
              ))}
            </ul>
          )}
          {result.error && <p className="text-xs text-red-700 mt-2">Error: {result.error}</p>}
        </div>
      )}
      <div className="text-xs text-ink-400 space-y-1.5 pt-2 border-t border-ink-100">
        <p>
          <strong>Screening sources:</strong> OpenSanctions free aggregate (UN, EU, UK HMT, US OFAC, Interpol, PEPs, and the UAE Local Terrorist List).
        </p>
        <p>
          <strong>For UAE-specific compliance</strong>, the UAE Executive Office of the Anti-Money Laundering and Counter Terrorism Financing Committee (EOCN) maintains the official Local Terrorist List at{" "}
          <a href="https://www.uaeiec.gov.ae/en-us/un-page" target="_blank" rel="noopener" className="text-ink-600 hover:underline">uaeiec.gov.ae</a>.
          OpenSanctions ingests this list. For deeper UAE/GCC coverage, consider commercial providers (ComplyAdvantage, Refinitiv World-Check, Dow Jones Risk &amp; Compliance, LexisNexis) — they offer UAE Central Bank watchlists, adverse media in Arabic, and stricter SLA. Contact us to integrate.
        </p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const m: Record<string, { c: string; label: string }> = {
    approved: { c: "bg-emerald-100 text-emerald-800 ring-emerald-300", label: "Approved" },
    rejected: { c: "bg-red-100 text-red-800 ring-red-300", label: "Rejected — please re-upload" },
    pending: { c: "bg-ink-100 text-ink-700 ring-ink-300", label: "Pending review" }
  };
  const s = m[status] || m.pending;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${s.c}`}>
      {s.label}
    </span>
  );
}

export function KycStatusBadge({ status }: { status: string }) {
  const m: Record<string, { c: string; label: string }> = {
    submitted: { c: "bg-blue-100 text-blue-800", label: "Submitted for review" },
    in_review: { c: "bg-amber-100 text-amber-800", label: "In review" },
    approved: { c: "bg-emerald-100 text-emerald-800", label: "KYC Approved" },
    rejected: { c: "bg-red-100 text-red-800", label: "KYC Rejected" },
    missing_docs: { c: "bg-amber-100 text-amber-800", label: "Awaiting missing documents" }
  };
  const s = m[status] || m.submitted;
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${s.c}`}>
      {s.label}
    </span>
  );
}
