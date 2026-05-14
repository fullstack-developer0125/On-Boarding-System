import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { saveEncryptedFile } from "@/lib/storage";
import { renderTemplate } from "@/lib/templates";
import { htmlToPdf } from "@/lib/pdf";
import { sendMail } from "@/lib/email";
import { formDataSchema } from "@/lib/kycSchema";
import { screenName, type SanctionsResult } from "@/lib/sanctionsCheck";

export const runtime = "nodejs";
export const maxDuration = 300;

const ACCEPT_PREFIXES = ["application/pdf", "image/"];

export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  let inv: Awaited<ReturnType<typeof db.invitation.findByToken>>;
  try {
    inv = await db.invitation.findByToken(params.token);
  } catch (e: any) {
    console.error("[submit] db.findByToken failed:", e?.stack || e);
    return NextResponse.json({ error: `Database error: ${e?.message || "lookup failed"}` }, { status: 500 });
  }
  if (!inv) return NextResponse.json({ error: "Invalid invitation" }, { status: 404 });

  try {
    const existing = await db.invitation.findWithSubmissionAndFiles(inv.id);
    if (existing?.submission) return NextResponse.json({ error: "Already submitted" }, { status: 409 });
  } catch (e: any) {
    console.error("[submit] db.findWithSubmission failed:", e?.stack || e);
    return NextResponse.json({ error: `Database error: ${e?.message || "lookup failed"}` }, { status: 500 });
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || "";

  let formObj: unknown;
  let signatureDataUrl = "";
  const fileEntries: { category: string; file: File }[] = [];

  try {
    const fd = await req.formData();
    const formDataRaw = fd.get("formData");
    const sigRaw = fd.get("signatureDataUrl");
    if (typeof formDataRaw !== "string") throw new Error("Missing formData");
    if (typeof sigRaw !== "string" || !sigRaw.startsWith("data:image/")) throw new Error("Missing signature");
    formObj = JSON.parse(formDataRaw);
    signatureDataUrl = sigRaw;
    for (const [k, v] of fd.entries()) {
      if (k.startsWith("file:") && v instanceof File) {
        const category = k.slice(5);
        if (!ACCEPT_PREFIXES.some((p) => v.type.startsWith(p))) {
          return NextResponse.json({ error: `Invalid file type for ${category}` }, { status: 400 });
        }
        if (v.size > 15 * 1024 * 1024) {
          return NextResponse.json({ error: `File too large for ${category}` }, { status: 400 });
        }
        fileEntries.push({ category, file: v });
      }
    }
  } catch (e: any) {
    return NextResponse.json({ error: `Bad request: ${e.message}` }, { status: 400 });
  }

  const parsed = formDataSchema.safeParse(formObj);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }
  const formData = parsed.data;

  const requiredCats =
    formData.legalStatus === "individual"
      ? ["passport", "bank_ref", "utility_bill", ...(formData.poa.acting === "yes" ? ["poa"] : [])]
      : ["passport", "bank_ref", "utility_bill", "trade_license", "shareholders_list"];
  for (const cat of requiredCats) {
    if (!fileEntries.some((f) => f.category === cat)) {
      return NextResponse.json({ error: `Missing required file: ${cat}` }, { status: 400 });
    }
  }

  try {
    const submissionId = crypto.randomUUID();
    const signedAt = new Date();
    const hash = crypto
      .createHash("sha256")
      .update(JSON.stringify({ formData, signatureDataUrl, signedAt: signedAt.toISOString(), ip }))
      .digest("hex");

    const uploaded: { category: string; originalName: string; storedPath: string; mimeType: string; size: number }[] = [];
    for (const { category, file } of fileEntries) {
      const buf = Buffer.from(await file.arrayBuffer());
      const ext = path.extname(file.name).slice(1) || mimeToExt(file.type);
      const storedPath = await saveEncryptedFile(buf, ext);
      uploaded.push({
        category,
        originalName: file.name,
        storedPath,
        mimeType: file.type,
        size: file.size
      });
    }

    const submitterName =
      formData.legalStatus === "individual" ? formData.individual.fullName : formData.company.legalName;
    const submitterEmail =
      formData.legalStatus === "individual" ? formData.individual.email : formData.company.email;

    // AML/Sanctions screening (informational — does not block submission)
    let sanctionsResult: SanctionsResult | null = null;
    try {
      sanctionsResult = await screenName(
        submitterName,
        formData.legalStatus === "individual" ? "Person" : "Company"
      );
    } catch (e) {
      console.error("[submit] sanctions screening failed:", e);
    }

    // Pull client details from the actual form submission, not just the invitation
    const clientLegalName = formData.legalStatus === "company"
      ? formData.company.legalName
      : formData.individual.fullName;
    const clientAddress = formData.legalStatus === "company"
      ? `${formData.company.address}${formData.company.cityCountryIncorporation ? ", " + formData.company.cityCountryIncorporation : ""}`
      : `${formData.individual.address}${formData.individual.cityCountry ? ", " + formData.individual.cityCountry : ""}`;
    const clientPhone = formData.legalStatus === "company"
      ? formData.company.phone
      : formData.individual.phone;
    const clientContactPerson = formData.legalStatus === "company"
      ? `${formData.company.contactPersonName}${formData.company.contactPersonDesignation ? " (" + formData.company.contactPersonDesignation + ")" : ""}`
      : formData.individual.fullName;

    const ctx = {
      firm: {
        name: process.env.FIRM_NAME || "Kadernani & Company Legal Consultants Ltd",
        address: process.env.FIRM_ADDRESS || "United Arab Emirates",
        email: process.env.FIRM_EMAIL || "",
        phone: process.env.FIRM_PHONE || ""
      },
      invitation: {
        fees: inv.fees,
        paymentTerms: inv.paymentTerms,
        scopeOfWork: inv.scopeOfWork,
        serviceType: inv.serviceType || "",
        internalRef: inv.internalRef || "",
        firmContactName: inv.firmContactName || (process.env.FIRM_CONTACT_NAME || "Mr. Eric Alksibati"),
        firmContactPhone: inv.firmContactPhone || (process.env.FIRM_CONTACT_PHONE || "+971 50 859 5327"),
        firmContactEmail: inv.firmContactEmail || (process.env.FIRM_CONTACT_EMAIL || "corporate@kadernanilaw.com")
      },
      client: {
        email: inv.clientEmail,
        submitterName,
        legalName: clientLegalName,
        address: clientAddress,
        phone: clientPhone,
        contactPerson: clientContactPerson,
        isCompany: formData.legalStatus === "company"
      },
      formData,
      signature: {
        dataUrl: signatureDataUrl,
        ip,
        signedAt: signedAt.toISOString(),
        hash,
        userAgent
      },
      firmSignatureUrl: await loadFirmSignatureDataUrl(),
      firmLogoUrl: await loadFirmLogoDataUrl(),
      today: signedAt.toISOString().slice(0, 10)
    };

    const agreementHtml = await renderTemplate("engagement-agreement", ctx);
    const welcomeHtml = await renderTemplate("welcome-letter", ctx);
    const termsHtml = await renderTemplate("terms-of-services", ctx);
    const declarationHtml = await renderTemplate("declaration", ctx);

    const agreementPdf = await htmlToPdf(agreementHtml);
    const welcomePdf = await htmlToPdf(welcomeHtml);
    const termsPdf = await htmlToPdf(termsHtml);
    const declarationPdf = await htmlToPdf(declarationHtml);

    const agreementPath = await saveEncryptedFile(agreementPdf, "pdf");
    const welcomePath = await saveEncryptedFile(welcomePdf, "pdf");
    const termsPath = await saveEncryptedFile(termsPdf, "pdf");
    const declarationPath = await saveEncryptedFile(declarationPdf, "pdf");

    await db.submission.createWithFilesAndUpdateInvitation({
      id: submissionId,
      invitationId: inv.id,
      formData: JSON.stringify(formData),
      signatureDataUrl,
      signedIp: ip,
      signedAt,
      signedHash: hash,
      userAgent,
      agreementPdfPath: agreementPath,
      welcomeLetterPdfPath: welcomePath,
      termsPdfPath: termsPath,
      declarationPdfPath: declarationPath,
      files: uploaded
    });

    const adminEmail = process.env.ADMIN_EMAIL || "";
    const firmName = process.env.FIRM_NAME || "Kadernani & Company";

    const attachmentsClient = [
      { filename: "Engagement Agreement (signed).pdf", content: agreementPdf, contentType: "application/pdf" },
      { filename: "Welcome Letter.pdf", content: welcomePdf, contentType: "application/pdf" },
      { filename: "Terms of Services.pdf", content: termsPdf, contentType: "application/pdf" }
    ];
    const attachmentsAdmin = [
      ...attachmentsClient,
      { filename: "Signed Declaration.pdf", content: declarationPdf, contentType: "application/pdf" }
    ];

    try {
      await sendMail({
        to: submitterEmail,
        subject: `${firmName} — Your signed engagement documents`,
        html: clientEmailHtml({ firmName, name: submitterName }),
        attachments: attachmentsClient
      });
    } catch (mailErr) {
      console.error("[submit] client email failed:", mailErr);
    }

    if (adminEmail) {
      try {
        const subjectPrefix = sanctionsResult?.hasHits ? "⚠ AML HIT — " : "";
        await sendMail({
          to: adminEmail,
          subject: `${subjectPrefix}${firmName} — New signed onboarding: ${submitterName}`,
          html: adminEmailHtml({ submitterName, submitterEmail, ip, userAgent, signedAt: signedAt.toISOString(), hash, sanctionsResult }),
          attachments: attachmentsAdmin
        });
      } catch (mailErr) {
        console.error("[submit] admin email failed:", mailErr);
      }
    }

    await db.invitation.update(inv.id, { status: "sent" });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[submit] processing failed:", e?.stack || e);
    const message = e?.message || "Submission processing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real;
  return req.ip || "unknown";
}

function mimeToExt(mime: string) {
  if (mime === "application/pdf") return "pdf";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return "bin";
}

function clientEmailHtml({ firmName, name }: { firmName: string; name: string }) {
  return `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1f2937">
      <h2 style="color:#0f3460">Thank you, ${escapeHtml(name)}</h2>
      <p>We have received your signed onboarding submission. Attached please find:</p>
      <ul>
        <li>Engagement Agreement (signed by both parties)</li>
        <li>Welcome Letter</li>
        <li>Terms of Services</li>
      </ul>
      <p>Please retain these documents for your records. We will be in touch shortly.</p>
      <p style="font-size:12px;color:#6b7280;margin-top:24px">— ${escapeHtml(firmName)}</p>
    </div>`;
}

function adminEmailHtml(o: {
  submitterName: string;
  submitterEmail: string;
  ip: string;
  userAgent: string;
  signedAt: string;
  hash: string;
  sanctionsResult?: SanctionsResult | null;
}) {
  const sanctionsHtml = renderSanctionsBlock(o.sanctionsResult);
  return `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;padding:20px;color:#1f2937">
      <h2 style="color:#0f3460">New signed onboarding</h2>
      <table style="font-size:13px;border-collapse:collapse">
        <tr><td style="padding:4px 8px"><strong>Client</strong></td><td>${escapeHtml(o.submitterName)} &lt;${escapeHtml(o.submitterEmail)}&gt;</td></tr>
        <tr><td style="padding:4px 8px"><strong>Signed at</strong></td><td>${escapeHtml(o.signedAt)}</td></tr>
        <tr><td style="padding:4px 8px"><strong>IP address</strong></td><td>${escapeHtml(o.ip)}</td></tr>
        <tr><td style="padding:4px 8px"><strong>User agent</strong></td><td>${escapeHtml(o.userAgent)}</td></tr>
        <tr><td style="padding:4px 8px"><strong>SHA-256</strong></td><td style="font-family:monospace;font-size:11px">${escapeHtml(o.hash)}</td></tr>
      </table>
      ${sanctionsHtml}
      <p style="margin-top:16px">All four documents are attached. Uploaded identification documents are available in the admin dashboard (encrypted at rest).</p>
    </div>`;
}

function renderSanctionsBlock(r: SanctionsResult | null | undefined): string {
  if (!r) return "";
  const titleColor = r.hasHits ? "#b91c1c" : (r.checked ? "#0a7c2f" : "#6b7280");
  const bgColor = r.hasHits ? "#fef2f2" : (r.checked ? "#f0fdf4" : "#f9fafb");
  const borderColor = r.hasHits ? "#fca5a5" : (r.checked ? "#86efac" : "#d1d5db");
  const headline = r.hasHits ? "⚠ Potential AML / sanctions match" : (r.checked ? "✓ AML / sanctions: clear" : "AML / sanctions: not checked");
  const summary = !r.checked
    ? `Screening could not run: ${escapeHtml(r.error || "unknown")}.`
    : (r.hasHits
      ? `<strong>The screened name returned potential matches against sanctions, PEP or watchlist data.</strong> Please review carefully before commencing work.`
      : `No sanctions, PEP or watchlist matches found for the submitted name.`);
  const matches = r.matches.slice(0, 5).map((m) => {
    const topics = m.topics.length ? ` <em style="color:#6b7280">[${m.topics.map(escapeHtml).join(", ")}]</em>` : "";
    const datasets = m.datasets.slice(0, 3).join(", ");
    return `<li><strong>${escapeHtml(m.caption)}</strong> &mdash; score ${(m.score * 100).toFixed(0)}%${topics}${datasets ? `<br/><span style="color:#6b7280;font-size:11px">${escapeHtml(datasets)}</span>` : ""}</li>`;
  }).join("");
  const matchesBlock = r.checked && matches
    ? `<ul style="margin:8px 0 0 16px;padding:0;font-size:12px">${matches}</ul>`
    : "";
  return `
    <div style="margin-top:16px;padding:12px 14px;background:${bgColor};border:1px solid ${borderColor};border-radius:6px">
      <div style="color:${titleColor};font-weight:600;font-size:13px">${headline}</div>
      <p style="margin:6px 0;font-size:12px;color:#374151">Query: <code>${escapeHtml(r.query)}</code></p>
      <p style="margin:6px 0;font-size:12px;color:#374151">${summary}</p>
      ${matchesBlock}
      <p style="margin:8px 0 0;font-size:11px;color:#6b7280">Screening provided by OpenSanctions (UN, US, EU, UK, UAE and other watchlists). Manual review is recommended.</p>
    </div>`;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function loadFirmSignatureDataUrl(): Promise<string> {
  const sigPath = process.env.FIRM_SIGNATURE_PATH;
  if (!sigPath) return "";
  try {
    const resolved = path.resolve(process.cwd(), sigPath);
    const buf = await fs.readFile(resolved);
    const ext = path.extname(sigPath).slice(1).toLowerCase();
    const mime = ext === "png" ? "image/png" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "image/png";
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
}

async function loadFirmLogoDataUrl(): Promise<string> {
  // Prefer file on disk (allows hot-swapping); fall back to embedded.
  const candidates = [
    process.env.FIRM_LOGO_PATH,
    "public/logo.jpg",
    "public/logo.png",
    "public/logo.jpeg"
  ].filter(Boolean) as string[];
  for (const candidate of candidates) {
    try {
      const resolved = path.resolve(process.cwd(), candidate);
      const buf = await fs.readFile(resolved);
      const ext = path.extname(candidate).slice(1).toLowerCase();
      const mime = ext === "png" ? "image/png" : (ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "image/png");
      return `data:${mime};base64,${buf.toString("base64")}`;
    } catch {
      continue;
    }
  }
  try {
    const { FIRM_LOGO_DATA_URL } = await import("@/lib/firmLogoData");
    return FIRM_LOGO_DATA_URL || "";
  } catch {
    return "";
  }
}
