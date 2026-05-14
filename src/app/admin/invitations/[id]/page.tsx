import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import AdminNav from "@/components/AdminNav";
import { FileReviewList, KycActions, RiskRatingWidget, ScreeningWidget, KycStatusBadge } from "./ReviewWidgets";

export const dynamic = "force-dynamic";

export default async function InvitationDetail({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session.isAdmin) redirect("/admin/login");

  const inv = await db.invitation.findWithSubmissionAndFiles(params.id);
  if (!inv) notFound();

  const sub = inv.submission;
  const formData = sub ? JSON.parse(sub.formData) : null;
  const submitterName = formData
    ? formData.legalStatus === "individual"
      ? formData.individual?.fullName
      : formData.company?.legalName
    : "";

  let screeningResult: any | null = null;
  if (sub?.screeningResult) {
    try { screeningResult = JSON.parse(sub.screeningResult); } catch {}
  }

  return (
    <>
      <AdminNav />
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-6 animate-fade-up">
        <Link href="/admin" className="btn-link">← Back to dashboard</Link>

        <header className="card card-body">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.3em] text-gold-700 font-medium">Invitation</p>
              <h1 className="font-serif text-3xl text-ink-900 mt-2">{submitterName || inv.clientName || inv.clientEmail}</h1>
              <p className="text-sm text-ink-500 mt-1">{inv.clientEmail}</p>
              {sub && (
                <div className="mt-3 flex items-center gap-3">
                  <KycStatusBadge status={sub.kycStatus || "submitted"} />
                  <span className="text-xs text-ink-400">· Created {fmt(inv.createdAt)}</span>
                  {sub.kycReviewedAt && <span className="text-xs text-ink-400">· Reviewed {fmt(sub.kycReviewedAt)}</span>}
                </div>
              )}
            </div>
          </div>
          {(inv.serviceType || inv.internalRef) && (
            <div className="mt-5 pt-5 border-t border-ink-100 grid grid-cols-2 gap-6 text-sm">
              {inv.serviceType && <KV label="Service type" value={inv.serviceType} />}
              {inv.internalRef && <KV label="Internal reference" value={inv.internalRef} />}
            </div>
          )}
        </header>

        <section className="card card-body">
          <h2 className="section-title">Engagement points</h2>
          <div className="space-y-4">
            <Box title="Fees" body={inv.fees} />
            <Box title="Scope of work" body={inv.scopeOfWork} />
          </div>
        </section>

        {!sub && (
          <div className="card card-body text-center py-10">
            <div className="font-serif text-2xl text-ink-300 italic">Awaiting client</div>
            <p className="text-sm text-ink-500 mt-2">The client has not yet completed and signed the onboarding.</p>
          </div>
        )}

        {sub && (
          <>
            {/* Review actions + risk rating side by side */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="card card-body">
                <h2 className="section-title">Review actions</h2>
                <KycActions invitationId={inv.id} currentStatus={sub.kycStatus || "submitted"} />
                {sub.kycNotes && (
                  <p className="mt-3 text-xs text-ink-500 italic">Notes: {sub.kycNotes}</p>
                )}
              </section>

              <section className="card card-body">
                <h2 className="section-title">Risk rating</h2>
                <RiskRatingWidget
                  invitationId={inv.id}
                  current={sub.riskRating}
                  currentRationale={sub.riskRationale}
                />
              </section>
            </div>

            {/* Sanctions / PEP screening */}
            <section className="card card-body">
              <h2 className="section-title">Sanctions and PEP screening</h2>
              <ScreeningWidget invitationId={inv.id} currentResult={screeningResult} />
            </section>

            {/* Documents — approve / reject per file */}
            <section className="card card-body">
              <h2 className="section-title">Documents</h2>
              <p className="text-sm text-ink-500 -mt-3 mb-3">
                Review each uploaded document. Reject with a reason if unclear, expired, or wrong file. The client can be asked to re-upload via &ldquo;Request missing documents&rdquo;.
              </p>
              <FileReviewList files={sub.files.map(f => ({
                id: f.id, category: f.category, originalName: f.originalName,
                storedPath: f.storedPath, size: f.size, mimeType: f.mimeType,
                reviewStatus: f.reviewStatus || "pending",
                rejectionReason: f.rejectionReason
              }))} />
            </section>

            {/* Generated documents */}
            <section className="card card-body">
              <h2 className="section-title">Generated documents</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sub.agreementPdfPath && <Doc href={`/api/admin/files/${encodeURIComponent(sub.agreementPdfPath)}?name=engagement-agreement.pdf`} title="Engagement Agreement" desc="Signed by client and firm" accent />}
                {sub.welcomeLetterPdfPath && <Doc href={`/api/admin/files/${encodeURIComponent(sub.welcomeLetterPdfPath)}?name=welcome-letter.pdf`} title="Welcome Letter" desc="Personalised onboarding letter" />}
                {sub.termsPdfPath && <Doc href={`/api/admin/files/${encodeURIComponent(sub.termsPdfPath)}?name=terms-of-services.pdf`} title="Terms of Services" desc="UAE-law T&C" />}
                {sub.declarationPdfPath && <Doc href={`/api/admin/files/${encodeURIComponent(sub.declarationPdfPath)}?name=signed-declaration.pdf`} title="Signed Declaration" desc="16-clause AML/KYC declaration" />}
              </div>
            </section>

            {/* Audit + raw form data */}
            <section className="card card-body">
              <h2 className="section-title">Signing audit</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <KV label="Signed at" value={fmt(sub.signedAt)} mono />
                <KV label="IP address" value={sub.signedIp} mono />
                <KV label="User agent" value={sub.userAgent || "—"} fullSpan />
                <KV label="SHA-256 of submission" value={sub.signedHash} fullSpan mono />
              </div>
            </section>

            <section className="card card-body">
              <h2 className="section-title">Submitted form data</h2>
              <details>
                <summary className="cursor-pointer text-sm text-ink-600 hover:text-ink-900">Show full JSON</summary>
                <pre className="text-xs bg-ink-50 mt-3 p-4 rounded-lg overflow-x-auto leading-relaxed">{JSON.stringify(formData, null, 2)}</pre>
              </details>
            </section>
          </>
        )}
      </main>
    </>
  );
}

function fmt(d: Date) {
  return d.toISOString().slice(0, 19).replace("T", " ") + " UTC";
}

function Box({ title, body }: { title: string; body: string }) {
  return (
    <div className="border-l-2 border-gold pl-4 py-1">
      <p className="text-[11px] uppercase tracking-[0.25em] text-gold-700 font-medium">{title}</p>
      <p className="text-sm text-ink-800 whitespace-pre-line mt-1.5 leading-relaxed">{body || "—"}</p>
    </div>
  );
}

function KV({ label, value, mono, fullSpan }: { label: string; value: string; mono?: boolean; fullSpan?: boolean }) {
  return (
    <div className={fullSpan ? "md:col-span-2" : ""}>
      <p className="text-[11px] uppercase tracking-[0.2em] text-ink-400 font-medium">{label}</p>
      <p className={`mt-1 text-ink-800 ${mono ? "font-mono text-xs break-all" : ""}`}>{value}</p>
    </div>
  );
}

function Doc({ href, title, desc, accent }: { href: string; title: string; desc: string; accent?: boolean }) {
  return (
    <a
      href={href}
      className={`group flex items-center gap-4 p-4 rounded-xl border transition ${
        accent ? "border-gold/40 bg-gold-50 hover:bg-gold-100 hover:border-gold/60" : "border-ink-100 hover:border-ink-200 hover:bg-ink-50/50"
      }`}
    >
      <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${accent ? "bg-gold text-white" : "bg-ink-50 text-ink-700"}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-ink-900">{title}</p>
        <p className="text-xs text-ink-500 mt-0.5">{desc}</p>
      </div>
      <span className="text-ink-300 group-hover:text-ink-700 transition" aria-hidden>↓</span>
    </a>
  );
}
