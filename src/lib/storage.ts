import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

const STORAGE_DIR = process.env.STORAGE_DIR || "./storage";
const KEY_HEX = process.env.ENCRYPTION_KEY || "";

function getKey(): Buffer {
  if (!KEY_HEX || KEY_HEX.length !== 64) {
    throw new Error(
      "ENCRYPTION_KEY must be set to 64 hex chars (32 bytes). Generate with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
    );
  }
  return Buffer.from(KEY_HEX, "hex");
}

export async function ensureStorageDir() {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
}

export async function saveEncryptedFile(buffer: Buffer, ext: string): Promise<string> {
  await ensureStorageDir();
  const id = crypto.randomBytes(16).toString("hex");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  const filename = `${id}${ext ? "." + ext.replace(/^\./, "") : ""}.enc`;
  const fullPath = path.join(STORAGE_DIR, filename);
  await fs.writeFile(fullPath, Buffer.concat([iv, tag, encrypted]));
  return filename;
}

export async function readEncryptedFile(filename: string): Promise<Buffer> {
  const fullPath = path.join(STORAGE_DIR, filename);
  const data = await fs.readFile(fullPath);
  const iv = data.subarray(0, 12);
  const tag = data.subarray(12, 28);
  const encrypted = data.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export function storagePath(filename: string): string {
  return path.join(STORAGE_DIR, filename);
}
