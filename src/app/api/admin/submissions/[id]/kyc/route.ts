import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { sendMail } from "@/lib/email";

export const runtime = "nodejs";

const VALID_STATUSES = ["in_review", "approved", "rejected", "missing_docs"] as const;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const status = body?.status;
  const notes = typeof body?.notes === "string" ? body.notes.trim() : "";

  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: `status must be one of ${VALID_STATUSES.join(", ")}` }, { status: 400 });
  }
  if ((status === "rejected" || status === "missing_docs") && !notes) {
    return NextResponse.json({ error: "Notes are required when rejecting or requesting documents" }, { status: 400 });
  }

  try {
    const inv = await db.invitation.findWithSubmissionAndFiles(params.id);
    if (!inv?.submission) return NextResponse.json({ error: "Submission not found" }, { status: 404 });

    await db.submissionReview.setKyc(inv.submission.id, status, notes || null);

    // Notify client when admin requests changes
    if (status === "missing_docs" || status === "rejected") {
      try {
        const formData = JSON.parse(inv.submission.formData);
        const clientName = formData?.legalStatus === "company"
          ? formData.company?.legalName
          : formData.individual?.fullName;
        const inviteUrl = `${process.env.APP_URL || "https://onboarding-kclc.com"}/invite/${inv.token}`;
        const firmName = process.env.FIRM_NAME || "Kadernani & Company Legal Consultants Ltd";
        const rejectedFiles = inv.submission.files.filter((f) => f.reviewStatus === "rejected");
        const action = status === "missing_docs" ? "additional documents are needed" : "your KYC has been declined";

        const rejectedListHtml = rejectedFiles.length
          ? `<p><strong>Rejected documents (please re-upload):</strong></p><ul>${rejectedFiles.map((f) => `<li>${escapeHtml(catLabel(f.category))} &mdash; <em>${escapeHtml(f.rejectionReason || "")}</em></li>`).join("")}</ul>`
          : "";
        const subject = status === "missing_docs"
          ? `${firmName} — Additional documents required`
          : `${firmName} — Onboarding update required`;
        const html = `
          <div style="font-family:Segoe UI,Arial,sans-serif;max-width:580px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.6;font-size:14px">
            <p>Hi ${escapeHtml(clientName || "there")},</p>
            <p>Thank you for completing your onboarding submission. After our review, ${action}.</p>
            <p style="background:#fef3c7;border-left:4px solid #f59e0b;padding:12px;margin:16px 0"><strong>Reviewer notes:</strong><br/>${escapeHtml(notes).replace(/\n/g, "<br/>")}</p>
            ${rejectedListHtml}
            <p>Please use the link below to log back in and update your submission:</p>
            <p><a href="${inviteUrl}" style="background:#0f3460;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;font-weight:500">Open my onboarding</a></p>
            <p style="font-size:13px;color:#4b5563">Or copy this URL: <a href="${inviteUrl}">${inviteUrl}</a></p>
            <p>If you have any questions, just reply to this email or call our office.</p>
            <p>Kind regards,<br/>${escapeHtml(firmName)}</p>
          </div>`;
        const text = `Hi ${clientName || ""},\n\nThank you for completing your onboarding. After review, ${action}.\n\nReviewer notes:\n${notes}\n\n${rejectedFiles.length ? "Rejected documents:\n" + rejectedFiles.map(f => `- ${catLabel(f.category)} — ${f.rejectionReason || ""}`).join("\n") + "\n\n" : ""}Please open your onboarding to update: ${inviteUrl}\n\nKind regards,\n${firmName}`;

        await sendMail({ to: inv.clientEmail, subject, html, text });
      } catch (mailErr) {
        console.error("[kyc] notify email failed:", mailErr);
        // Don't fail the request if email fails — admin can resend later.
      }
    }

    return NextResponse.json({ ok: true, kycStatus: status });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Update failed" }, { status: 500 });
  }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function catLabel(cat: string) {
  const m: Record<string, string> = {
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
  return m[cat] || cat;
}
