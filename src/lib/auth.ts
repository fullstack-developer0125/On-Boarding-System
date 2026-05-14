import { getIronSession, SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";

export type AdminSession = { isAdmin?: boolean };

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET || "change-me-in-prod-32-chars-minimum-please",
  cookieName: "kdn_admin_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 8
  }
};

export async function getSession() {
  return getIronSession<AdminSession>(cookies(), sessionOptions);
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session.isAdmin) throw new Response("Unauthorized", { status: 401 });
  return session;
}

export function verifyAdminPassword(password: string): boolean {
  const plain = process.env.ADMIN_PASSWORD;
  if (plain) return password === plain;

  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash) return false;
  return bcrypt.compareSync(password, hash);
}
