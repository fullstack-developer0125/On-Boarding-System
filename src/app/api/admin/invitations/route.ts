import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { sendMail } from "@/lib/email";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.clientEmail !== "string") {
    return NextResponse.json({ error: "clientEmail required" }, { status: 400 });
  }
  const trimmedName = (body.clientName || "").trim();
  if (!trimmedName || trimmedName.split(/\s+/).length < 2) {
    return NextResponse.json({ error: "Client full name (first and last) is required" }, { status: 400 });
  }

  const token = crypto.randomBytes(24).toString("base64url");
  const inv = await db.invitation.create({
    token,
    clientEmail: body.clientEmail.trim(),
    clientName: trimmedName,
    fees: body.fees || "",
    paymentTerms: body.paymentTerms || "",
    scopeOfWork: body.scopeOfWork || "",
    serviceType: body.serviceType || null,
    internalRef: body.internalRef || null,
    firmContactName: (body.firmContactName || "").trim() || null,
    firmContactPhone: (body.firmContactPhone || "").trim() || null,
    firmContactEmail: (body.firmContactEmail || "").trim() || null
  });

  const inviteUrl = `${process.env.APP_URL || "http://localhost:3000"}/invite/${token}`;

  try {
    await sendInvitationEmail(inv.clientEmail, inv.clientName, inviteUrl);
  } catch (e: any) {
    return NextResponse.json({
      ok: true,
      inviteUrl,
      warning: `Invitation created but email failed: ${e.message}`
    });
  }

  return NextResponse.json({ ok: true, inviteUrl });
}

async function sendInvitationEmail(to: string, name: string | null, url: string) {
  const firmName = process.env.FIRM_NAME || "Kadernani & Company Legal Consultants Ltd";
  const fullName = (name || "").trim();
  if (!fullName) {
    throw new Error("Client full name (First & Last Name) is required to send the invitation email.");
  }
  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:580px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.6;font-size:14px">
      <p>Hi ${escapeHtml(fullName)},</p>
      <p>Thank you for reaching Kadernani &amp; Company Legal Consultants Ltd.</p>
      <p>To move forward with your case, and to enable us to provide the best possible support, please complete the onboarding form here: <a href="${url}" style="color:#0f3460">${url}</a></p>
      <p>If the button does not work, copy and paste this URL:<br/><a href="${url}" style="color:#0f3460;word-break:break-all">${url}</a></p>
      <p>If you have any questions while filling it out, we&rsquo;re here to help&mdash;just reply to this email or give us a call.</p>
      <p>Kind regards,</p>
      <p>${escapeHtml(firmName)}</p>
    </div>`;
  const text = `Hi ${fullName},\n\nThank you for reaching Kadernani & Company Legal Consultants Ltd.\n\nTo move forward with your case, and to enable us to provide the best possible support, please complete the onboarding form here: ${url}\n\nIf the button does not work, copy and paste this URL:\n${url}\n\nIf you have any questions while filling it out, we're here to help—just reply to this email or give us a call.\n\nKind regards,\n\n${firmName}`;
  await sendMail({
    to,
    subject: `Kadernani & Company — Please complete your onboarding`,
    html,
    text
  });
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
