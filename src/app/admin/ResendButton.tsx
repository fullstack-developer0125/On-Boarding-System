"use client";

import { useState } from "react";

export default function ResendButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const click = async () => {
    setBusy(true);
    const res = await fetch(`/api/admin/invitations/${id}/resend`, { method: "POST" });
    setBusy(false);
    if (res.ok) {
      setDone(true);
      setTimeout(() => setDone(false), 3000);
    }
  };

  return (
    <button
      onClick={click}
      disabled={busy}
      className="btn-link disabled:opacity-50"
    >
      {done ? "Sent ✓" : busy ? "Sending…" : "Resend invite →"}
    </button>
  );
}
