import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import OnboardingForm from "./OnboardingForm";
import ReuploadForm from "./ReuploadForm";
import Wordmark from "@/components/Wordmark";

export const dynamic = "force-dynamic";

const CAT_LABELS: Record<string, string> = {
  passport: "Passport",
  bank_ref: "Bank reference letter",
  utility_bill: "Utility bill / Proof of address",
  id_card: "Emirates ID / National ID",
  poa: "Power of Attorney",
  trade_license: "Trade license",
  partnership_deed: "Partnership deed",
  shareholders_list: "Shareholders list",
  directors_proof: "Directors' domicile proof"
};

export default async function InvitePage({ params }: { params: { token: string } }) {
  const inv = await db.invitation.findByToken(params.token);
  if (!inv) notFound();

  const full = await db.invitation.findWithSubmissionAndFiles(inv.id);
  const submission = full?.submission ?? null;

  if (!inv.openedAt) {
    await db.invitation.update(inv.id, {
      openedAt: new Date(),
      status: inv.status === "pending" ? "opened" : inv.status
    });
  }

  // If admin requested changes, show re-upload UI instead of completion screen
  if (submission && (submission.kycStatus === "missing_docs" || submission.kycStatus === "rejected")) {
    const rejectedFiles = submission.files.filter((f) => f.reviewStatus === "rejected");
    const reuploadable = submission.files.map((f) => ({
      id: f.id,
      category: f.category,
      label: CAT_LABELS[f.category] || f.category,
      originalName: f.originalName,
      isRejected: f.reviewStatus === "rejected",
      rejectionReason: f.rejectionReason
    }));
    return (
      <main className="min-h-screen p-6 bg-sand">
        <div className="max-w-2xl mx-auto card card-body animate-fade-up">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="rgb(217,119,6)" strokeWidth="2.5"><path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /></svg>
            </div>
            <div className="flex-1">
              <h1 className="font-serif text-2xl text-ink-900">Action required on your onboarding</h1>
              <p className="text-sm text-ink-600 mt-2">
                {submission.kycStatus === "missing_docs"
                  ? "Our team has reviewed your submission and requires additional documents to complete your onboarding."
                  : "Our team has reviewed your submission and asked for some changes before we can finalise your engagement."}
              </p>
            </div>
          </div>

          {submission.kycNotes && (
            <div className="mt-5 p-4 bg-amber-50 border-l-4 border-amber-400 rounded-r">
              <p className="text-xs uppercase tracking-wider text-amber-800 font-semibold">Reviewer notes</p>
              <p className="text-sm text-ink-800 mt-1 whitespace-pre-line">{submission.kycNotes}</p>
            </div>
          )}

          {rejectedFiles.length > 0 && (
            <div className="mt-5">
              <p className="text-xs uppercase tracking-wider text-red-700 font-semibold mb-2">Specific documents flagged for re-upload</p>
              <ul className="divide-y divide-ink-100 border border-red-200 rounded-lg bg-red-50/40">
                {rejectedFiles.map((f) => (
                  <li key={f.id} className="p-4">
                    <p className="text-xs uppercase tracking-wider text-red-700 font-semibold">{CAT_LABELS[f.category] || f.category}</p>
                    <p className="text-sm text-ink-700 mt-1">Previous file: <span className="text-ink-400">{f.originalName}</span></p>
                    {f.rejectionReason && <p className="text-sm text-red-700 mt-1 italic">Reason: {f.rejectionReason}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6">
            <ReuploadForm token={inv.token} files={reuploadable} />
          </div>

          <p className="text-xs text-ink-400 mt-6 pt-4 border-t border-ink-100">
            Need help? Reply to the email we sent you or call our office. Kadernani &amp; Company Legal Consultants Ltd &middot; UAE
          </p>
        </div>
      </main>
    );
  }

  if (submission) {
    const isApproved = submission.kycStatus === "approved";
    const isInReview = submission.kycStatus === "in_review";
    const heading = isApproved
      ? "Onboarding approved"
      : isInReview
        ? "Documents received — under review"
        : "Submission complete";
    const message = isApproved ? (
      <>
        Your KYC has been approved. The signed engagement agreement, welcome letter,
        and Terms of Services were emailed to <strong className="text-ink-900">{inv.clientEmail}</strong>.
        Welcome on board.
      </>
    ) : isInReview ? (
      <>
        Thank you. Your updated documents have been received and our compliance team is reviewing them.
        We will notify <strong className="text-ink-900">{inv.clientEmail}</strong> by email once the review is complete.
      </>
    ) : (
      <>
        We have received your signed engagement and uploaded documents. Our team will review
        your file shortly. You will receive a confirmation at <strong className="text-ink-900">{inv.clientEmail}</strong> once
        your onboarding is approved.
      </>
    );
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-sand">
        <div className="max-w-xl w-full card card-body text-center animate-fade-up">
          <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center ${isInReview ? "bg-amber-100" : "bg-emerald-100"}`}>
            {isInReview ? (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgb(217,119,6)" strokeWidth="2.5"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgb(16,185,129)" strokeWidth="2.5"><path d="M20 6L9 17l-5-5" /></svg>
            )}
          </div>
          <h1 className="font-serif text-3xl text-ink-900 mt-5">{heading}</h1>
          <p className="text-sm text-ink-600 mt-3 leading-relaxed">{message}</p>
          <div className="divider-gold mx-auto mt-6" />
          <p className="text-xs text-ink-400">
            Kadernani &amp; Company Legal Consultants Ltd · UAE
          </p>
        </div>
      </main>
    );
  }

  return (
    <>
      {/* Hero header */}
      <header className="brand-panel text-white">
        <div className="relative z-10 max-w-5xl mx-auto px-6 pt-10 pb-10">
          <Wordmark tone="light" />
          <div className="mt-10 max-w-3xl">
            <p className="text-[11px] uppercase tracking-[0.4em] text-gold font-medium">
              Secure Client Onboarding
            </p>
            <h1 className="font-serif text-4xl md:text-5xl mt-4 leading-tight text-balance">
              Welcome{inv.clientName ? `, ${inv.clientName}` : ""}.
              <span className="block italic text-white/80 text-3xl md:text-4xl mt-1">
                Let&rsquo;s formalise your engagement.
              </span>
            </h1>
            <p className="text-white/70 mt-5 text-base leading-relaxed max-w-2xl">
              Please complete every section. All uploads are encrypted at rest and transmitted
              over HTTPS. Your electronic signature carries an audit trail with IP, timestamp
              and a cryptographic hash.
            </p>
          </div>
        </div>
      </header>

      <OnboardingForm
        token={inv.token}
        clientEmail={inv.clientEmail}
        clientName={inv.clientName || ""}
        fees={inv.fees}
        paymentTerms={inv.paymentTerms}
        scopeOfWork={inv.scopeOfWork}
        serviceType={inv.serviceType || ""}
      />

      <footer className="border-t border-ink-100 py-8 mt-12">
        <div className="max-w-5xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-ink-400">
            © {new Date().getFullYear()} Kadernani &amp; Company Legal Consultants Ltd
          </p>
          <p className="text-xs text-ink-400 flex items-center gap-3">
            <span>HTTPS</span>
            <span className="h-px w-6 bg-ink-200" />
            <span>AES-256 encrypted</span>
            <span className="h-px w-6 bg-ink-200" />
            <span>UAE law</span>
          </p>
        </div>
      </footer>
    </>
  );
}
