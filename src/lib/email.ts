// Email sender: prefers Resend (production), falls back to nodemailer SMTP otherwise.
import nodemailer from "nodemailer";
import { Resend } from "resend";

export type Attachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

let resend: Resend | null = null;
let transporter: nodemailer.Transporter | null = null;

function getResend() {
  if (resend) return resend;
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  resend = new Resend(key);
  return resend;
}

function getTransporter() {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST || "";
  const isLocal = host === "localhost" || host === "127.0.0.1";
  transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    tls: isLocal ? { rejectUnauthorized: false } : undefined
  });
  return transporter;
}

export async function sendMail(opts: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Attachment[];
}) {
  const from = process.env.MAIL_FROM || process.env.SMTP_FROM || "noreply@example.com";
  const recipients = Array.isArray(opts.to) ? opts.to : [opts.to];

  const r = getResend();
  if (r) {
    const result = await r.emails.send({
      from,
      to: recipients,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      attachments: opts.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType
      }))
    });
    if (result.error) throw new Error(result.error.message || "Resend send failed");
    return result.data;
  }

  return getTransporter().sendMail({
    from,
    to: recipients.join(","),
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    attachments: opts.attachments
  });
}
