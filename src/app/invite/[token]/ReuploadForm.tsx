"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ReuploadFile = {
  id: string;
  category: string;
  label: string;
  originalName: string;
  isRejected: boolean;
  rejectionReason: string | null;
};

const ACCEPT = "application/pdf,image/png,image/jpeg,image/webp";
const MAX_BYTES = 15 * 1024 * 1024;

export default function ReuploadForm({ token, files: existing }: { token: string; files: ReuploadFile[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Record<string, File | null>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setFile = (cat: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    if (f && f.size > MAX_BYTES) {
      setError(`${cat}: file is too large (max 15 MB)`);
      e.target.value = "";
      return;
    }
    setError(null);
    setPicked((prev) => ({ ...prev, [cat]: f }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const provided = Object.entries(picked).filter(([, f]) => f);
    if (provided.length === 0) {
      setError("Please select at least one replacement file to upload.");
      return;
    }

    setBusy(true);
    try {
      const fd = new FormData();
      for (const [cat, f] of provided) {
        if (f) fd.append(`file:${cat}`, f);
      }
      const res = await fetch(`/api/invite/${token}/reupload`, { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(j.error || `Upload failed (${res.status})`);
        setBusy(false);
        return;
      }
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Upload failed");
      setBusy(false);
    }
  };

  if (existing.length === 0) {
    return (
      <p className="text-sm text-ink-500 italic">
        No documents are available to replace. Please contact our office.
      </p>
    );
  }

  // Sort: rejected files first
  const sorted = [...existing].sort((a, b) => (a.isRejected === b.isRejected ? 0 : a.isRejected ? -1 : 1));
  const anyRejected = sorted.some((f) => f.isRejected);

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-ink-600">
        {anyRejected
          ? "Documents flagged below need to be replaced. You may also replace any other document on file if needed."
          : "Upload a replacement for any of the documents below. You only need to upload the ones the firm asked you to update."}
      </p>
      {sorted.map((rf) => (
        <div
          key={rf.id}
          className={`border rounded-lg p-4 ${rf.isRejected ? "border-red-300 bg-red-50/30" : "border-ink-200"}`}
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label className="text-xs uppercase tracking-wider font-semibold text-ink-900">
              {rf.label}
            </label>
            {rf.isRejected ? (
              <span className="text-[10px] uppercase tracking-wider text-red-700 font-semibold rounded-full bg-red-100 px-2 py-0.5 ring-1 ring-red-200">
                Re-upload required
              </span>
            ) : (
              <span className="text-[10px] uppercase tracking-wider text-ink-500 font-medium">
                Optional
              </span>
            )}
          </div>
          <p className="text-xs text-ink-500 mt-1">Currently on file: {rf.originalName}</p>
          {rf.isRejected && rf.rejectionReason && (
            <p className="text-xs text-red-700 mt-1 italic">Reason: {rf.rejectionReason}</p>
          )}
          <input
            type="file"
            accept={ACCEPT}
            onChange={setFile(rf.category)}
            className="block w-full mt-3 text-sm"
          />
          {picked[rf.category] && (
            <p className="text-xs text-emerald-700 mt-1">
              ✓ Selected: {picked[rf.category]!.name} ({(picked[rf.category]!.size / 1024).toFixed(1)} KB)
            </p>
          )}
        </div>
      ))}

      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-3">{error}</p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full px-5 py-3 rounded bg-ink text-white font-medium hover:bg-ink-900 disabled:opacity-50"
      >
        {busy ? "Uploading…" : "Submit replacement documents"}
      </button>

      <p className="text-xs text-ink-400 text-center">
        After submission, our team will re-review your file and notify you by email.
      </p>
    </form>
  );
}
