import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { db } from "@/lib/db";
import { saveEncryptedFile } from "@/lib/storage";
import { sendMail } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACCEPT_PREFIXES = ["application/pdf", "image/"];
const MAX_BYTES = 15 * 1024 * 1024;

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

export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const inv = await db.invitation.findByToken(params.token);
  if (!inv) return NextResponse.json({ error: "Invalid invitation" }, { status: 404 });

  const full = await db.invitation.findWithSubmissionAndFiles(inv.id);
  if (!full?.submission) {
    return NextResponse.json({ error: "No submission found for this invitation" }, { status: 404 });
  }
  const sub = full.submission;
  if (sub.kycStatus !== "missing_docs" && sub.kycStatus !== "rejected") {
    return NextResponse.json({ error: "Re-upload not currently allowed for this submission" }, { status: 409 });
  }

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch (e: any) {
    return NextResponse.json({ error: `Bad request: ${e.message}` }, { status: 400 });
  }

  // Build a map of category → existing file id.
  // Allow client to replace any file they previously uploaded (not just ones marked rejected),
  // because the admin may have requested changes without flagging specific files.
  const fileByCategory: Record<string, string> = {};
  for (const f of sub.files) {
    fileByCategory[f.category] = f.id;
  }

  let updated = 0;
  const errors: string[] = [];
  const uploadedCategories: string[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("file:") || !(v instanceof File)) continue;
    const category = k.slice(5);
    const fileId = fileByCategory[category];
    if (!fileId) {
      errors.push(`No existing document found for category: ${category}`);
      continue;
    }
    if (!ACCEPT_PREFIXES.some((p) => v.type.startsWith(p))) {
      errors.push(`Invalid file type for ${category}`);
      continue;
    }
    if (v.size > MAX_BYTES) {
      errors.push(`File too large for ${category}`);
      continue;
    }
    try {
      const buf = Buffer.from(await v.arrayBuffer());
      const ext = path.extname(v.name).slice(1) || mimeToExt(v.type);
      const storedPath = await saveEncryptedFile(buf, ext);
      // Update the existing UploadedFile row in place: new path, new name, reset review.
      await db.files.replace(fileId, {
        originalName: v.name,
        storedPath,
        mimeType: v.type,
        size: v.size
      });
      updated++;
      uploadedCategories.push(category);
    } catch (e: any) {
      errors.push(`Failed to save ${category}: ${e.message}`);
    }
  }

  if (updated === 0) {
    return NextResponse.json({ error: errors.join("; ") || "No files uploaded" }, { status: 400 });
  }

  // Reset submission status to in_review so admin sees it again
  await db.submissionReview.setKyc(sub.id, "in_review", "Client re-uploaded documents — awaiting review");

  // Notify admin that the client has re-uploaded
  const adminEmail = process.env.ADMIN_EMAIL || "";
  if (adminEmail) {
    try {
      let clientName = inv.clientName || inv.clientEmail;
      try {
        const formData = JSON.parse(sub.formData);
        clientName = formData?.legalStatus === "company"
          ? (formData.company?.legalName || clientName)
          : (formData.individual?.fullName || clientName);
      } catch { /* fall back to invitation client name */ }

      const firmName = process.env.FIRM_NAME || "Kadernani & Company Legal Consultants Ltd";
      const appUrl = process.env.APP_URL || "https://onboarding-kclc.com";
      const reviewUrl = `${appUrl}/admin/invitations/${inv.id}`;
      const listHtml = uploadedCategories.length
        ? `<ul>${uploadedCategories.map((c) => `<li>${escapeHtml(CAT_LABELS[c] || c)}</li>`).join("")}</ul>`
        : "";

      await sendMail({
        to: adminEmail,
        subject: `${firmName} — Client re-uploaded documents: ${clientName}`,
        html: `
          <div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.6;font-size:14px">
            <p><strong>${escapeHtml(clientName)}</strong> (${escapeHtml(inv.clientEmail)}) has uploaded replacement documents.</p>
            ${listHtml ? `<p><strong>Documents re-uploaded:</strong></p>${listHtml}` : ""}
            <p>The submission is now back in your review queue.</p>
            <p><a href="${reviewUrl}" style="background:#0f3460;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;font-weight:500">Open in admin</a></p>
            <p style="font-size:12px;color:#6b7280">Or copy this link: ${reviewUrl}</p>
          </div>`,
        text: `${clientName} (${inv.clientEmail}) has uploaded replacement documents.\n\n${uploadedCategories.length ? "Re-uploaded:\n" + uploadedCategories.map((c) => "- " + (CAT_LABELS[c] || c)).join("\n") + "\n\n" : ""}Open in admin: ${reviewUrl}`
      });
    } catch (mailErr) {
      console.error("[reupload] admin notify email failed:", mailErr);
      // Don't fail the request if email fails
    }
  }

  return NextResponse.json({ ok: true, updated, errors: errors.length ? errors : undefined });
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function mimeToExt(mime: string) {
  if (mime === "application/pdf") return "pdf";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return "bin";
}
