"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AdminNav from "@/components/AdminNav";

export default function NewInvitation() {
  const router = useRouter();
  const [form, setForm] = useState({
    clientEmail: "",
    clientName: "",
    serviceType: "",
    internalRef: "",
    fees: "",
    scopeOfWork: "",
    firmContactName: "",
    firmContactPhone: "",
    firmContactEmail: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [link, setLink] = useState("");
  const [warning, setWarning] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setWarning("");
    const res = await fetch("/api/admin/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    setLoading(false);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setLink(data.inviteUrl);
      if (data.warning) setWarning(data.warning);
    } else {
      setError(data.error || "Failed to create invitation");
    }
  };

  if (link) {
    return (
      <>
        <AdminNav />
        <main className="max-w-2xl mx-auto px-6 py-12 animate-fade-up">
          <div className="card card-body space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 text-emerald-700 text-xs uppercase tracking-[0.25em] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Invitation created
              </div>
              <h1 className="font-serif text-3xl text-ink-900 mt-3">Sent to {form.clientEmail}</h1>
              <p className="text-sm text-ink-500 mt-2">
                The client has been emailed a unique secure link. They will see the fees,
                payment terms, and scope of work you set, and may complete the onboarding at any time.
              </p>
            </div>

            {warning && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
                <strong>Note:</strong> {warning}
              </div>
            )}

            <div className="border border-ink-100 rounded-xl p-4 bg-sand">
              <p className="text-[11px] uppercase tracking-[0.25em] text-gold-700 font-medium">
                Direct link
              </p>
              <code className="block mt-2 text-xs break-all text-ink-700 select-all">{link}</code>
              <button
                onClick={() => navigator.clipboard.writeText(link)}
                className="mt-3 btn-ghost text-xs py-1.5 px-3"
              >
                Copy link
              </button>
            </div>

            <div className="flex gap-3 pt-2">
              <button className="btn-primary" onClick={() => router.push("/admin")}>
                ← Back to dashboard
              </button>
              <button
                className="btn-ghost"
                onClick={() => {
                  setLink("");
                  setWarning("");
                  setForm({ clientEmail: "", clientName: "", serviceType: "", internalRef: "", fees: "", scopeOfWork: "", firmContactName: "", firmContactPhone: "", firmContactEmail: "" });
                }}
              >
                Send another invitation
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <AdminNav />
      <main className="max-w-3xl mx-auto px-6 py-10 animate-fade-up">
        <div className="mb-8">
          <p className="text-[11px] uppercase tracking-[0.3em] text-gold-700 font-medium">New invitation</p>
          <h1 className="font-serif text-4xl text-ink-900 mt-2">Engage a new client</h1>
          <p className="text-ink-500 mt-2 text-sm">
            Set the engagement points for this client. They will appear in the client&rsquo;s
            onboarding form and on the engagement agreement they sign.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-6">
          {/* Client identity */}
          <section className="card card-body">
            <h2 className="section-title">Client identity</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label>Client email *</label>
                <input type="email" required value={form.clientEmail} onChange={set("clientEmail")} placeholder="client@example.com" />
                <p className="field-help">The invitation email will be sent to this address.</p>
              </div>
              <div>
                <label>Client full name (First &amp; Last) *</label>
                <input required value={form.clientName} onChange={set("clientName")} placeholder="e.g. John Smith" />
                <p className="field-help">Required. Enter the client&rsquo;s full name as it should appear in the email greeting (&ldquo;Hi [Full Name],&rdquo;), welcome letter, and engagement agreement.</p>
              </div>
              <div>
                <label>Service type</label>
                <input value={form.serviceType} onChange={set("serviceType")} placeholder="e.g. Corporate setup" />
              </div>
              <div>
                <label>Internal reference</label>
                <input value={form.internalRef} onChange={set("internalRef")} placeholder="e.g. KDN-2026-118" />
              </div>
            </div>
          </section>

          {/* Engagement points */}
          <section className="card card-body">
            <h2 className="section-title">Engagement points</h2>
            <p className="text-xs text-ink-500 mb-5 -mt-3 leading-relaxed max-w-2xl">
              These fields are merged into the engagement agreement the client signs.
              Write them as you would in a normal letter; line breaks are preserved.
            </p>
            <div className="space-y-5">
              <div>
                <label>Fees *</label>
                <textarea required value={form.fees} onChange={set("fees")} placeholder="e.g. AED 25,000 (fixed) — covers items A and B in the scope of work below." />
              </div>
              <div>
                <label>Scope of work *</label>
                <textarea required value={form.scopeOfWork} onChange={set("scopeOfWork")} placeholder="Describe in plain language what the firm will deliver under this engagement." className="min-h-[140px]" />
              </div>
            </div>
          </section>

          {/* Firm primary contact for this matter */}
          <section className="card card-body">
            <h2 className="section-title">Firm primary contact for this matter</h2>
            <p className="text-xs text-ink-500 mb-5 -mt-3 leading-relaxed max-w-2xl">
              Shown in the engagement agreement (Section 9.1) so the client knows who to call.
              Leave blank to fall back to the firm&rsquo;s general details.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label>Contact name</label>
                <input value={form.firmContactName} onChange={set("firmContactName")} placeholder="e.g. Mr. Eric Alksibati" />
              </div>
              <div>
                <label>Phone</label>
                <input value={form.firmContactPhone} onChange={set("firmContactPhone")} placeholder="+971 50 859 5327" />
              </div>
              <div>
                <label>Email</label>
                <input type="email" value={form.firmContactEmail} onChange={set("firmContactEmail")} placeholder="contact@kadernanilaw.com" />
              </div>
            </div>
          </section>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 animate-fade-in">
              <strong>Error:</strong> {error}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button className="btn-primary" disabled={loading}>
              {loading ? "Creating…" : "Create & send invitation"}
              {!loading && <span aria-hidden>→</span>}
            </button>
            <a className="btn-ghost" href="/admin">Cancel</a>
          </div>
        </form>
      </main>
    </>
  );
}
