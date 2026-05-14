import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { sendMail } from "@/lib/email";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const action = body?.action;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ error: "action must be 'approve' or 'reject'" }, { status: 400 });
  }
  if (action === "reject" && !reason) {
    return NextResponse.json({ error: "Rejection reason is required" }, { status: 400 });
  }

  try {
    const file = await db.files.findById(params.id);
    if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });
    await db.files.review(params.id, action === "approve" ? "approved" : "rejected", reason);

    let emailed = false;
    if (action === "reject") {
      // Flip the overall KYC status to "missing_docs" so the client's invite page
      // surfaces the re-upload UI (which keys off kycStatus, not per-file status).
      try {
        await db.submissionReview.setKyc(file.submissionId, "missing_docs", "Document rejected — awaiting client re-upload");
      } catch (kycErr) {
        console.error("[file-review] failed to set kycStatus on per-file reject:", kycErr);
      }
      try {
        emailed = await notifyClientOfRejection(file.submissionId, params.id, reason);
      } catch (mailErr) {
        console.error("[file-review] notify email failed:", mailErr);
      }
    }

    return NextResponse.json({
      ok: true,
      status: action === "approve" ? "approved" : "rejected",
      emailed
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Review failed" }, { status: 500 });
  }
}

async function notifyClientOfRejection(submissionId: string, justRejectedFileId: string, latestReason: string): Promise<boolean> {
  // Find the parent invitation by walking through listAllWithSubmission until we find the right submissionId,
  // then load full submission with files. We need invitation.token, clientEmail, and the file list.
  const all = await db.invitation.listAllWithSubmission();
  const match = all.find((row) => row.submission?.id === submissionId);
  if (!match) return false;
  const full = await db.invitation.findWithSubmissionAndFiles(match.id);
  if (!full?.submission) return false;

  const formData = (() => {
    try { return JSON.parse(full.submission.formData); } catch { return null; }
  })();
  const clientName = formData?.legalStatus === "company"
    ? formData?.company?.legalName
    : formData?.individual?.fullName;
  const inviteUrl = `${process.env.APP_URL || "http://localhost:3000"}/invite/${full.token}`;
  const firmName = process.env.FIRM_NAME || "Kadernani & Company Legal Consultants Ltd";

  const rejected = full.submission.files.filter((f) => f.reviewStatus === "rejected");
  const items = rejected.map((f) => ({
    category: f.category,
    reason: f.id === justRejectedFileId ? (latestReason || f.rejectionReason || "") : (f.rejectionReason || "")
  }));

  const listHtml = items
    .map((it) => `<li>${escapeHtml(catLabel(it.category))} &mdash; <em>${escapeHtml(it.reason)}</em></li>`)
    .join("");
  const listText = items
    .map((it) => `- ${catLabel(it.category)} — ${it.reason}`)
    .join("\n");

  const subject = `${firmName} — Additional documents required`;
  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:580px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.6;font-size:14px">
      <p>Hi ${escapeHtml(clientName || "there")},</p>
      <p>Thank you for your onboarding submission. After reviewing the documents you uploaded, we need you to re-upload the following items so we can proceed:</p>
      <ul>${listHtml}</ul>
      <p>Please use the link below to re-open your onboarding form and upload the corrected documents:</p>
      <p><a href="${inviteUrl}" style="background:#0f3460;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;font-weight:500">Open my onboarding</a></p>
      <p style="font-size:13px;color:#4b5563">Or copy this URL into your browser:<br/><a href="${inviteUrl}">${inviteUrl}</a></p>
      <p>If you have any questions, just reply to this email or call our office.</p>
      <p>Kind regards,<br/>${escapeHtml(firmName)}</p>
    </div>`;
  const text = `Hi ${clientName || ""},

Thank you for your onboarding submission. After reviewing the documents you uploaded, we need you to re-upload the following items:

${listText}

Please re-open your onboarding form to upload the corrected documents:
${inviteUrl}

Kind regards,
${firmName}`;

  await sendMail({ to: full.clientEmail, subject, html, text });
  return true;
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
