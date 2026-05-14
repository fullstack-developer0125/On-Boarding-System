"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DeleteButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const click = async () => {
    if (!confirm(`Delete invitation for "${label}"?\n\nThis will permanently remove the invitation, any submission and uploaded documents. This action cannot be undone.`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/invitations/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        alert(`Delete failed: ${j.error || res.status}`);
        setBusy(false);
        return;
      }
      router.refresh();
    } catch (e: any) {
      alert(`Delete failed: ${e.message}`);
      setBusy(false);
    }
  };

  return (
    <button
      onClick={click}
      disabled={busy}
      className="text-xs text-red-600 hover:text-red-800 hover:underline disabled:opacity-50"
      title="Delete this invitation permanently"
    >
      {busy ? "Deleting…" : "Delete"}
    </button>
  );
}
