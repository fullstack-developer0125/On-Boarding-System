#!/usr/bin/env node
// Update a single env var in the production .env without touching other secrets.
//   node scripts/cpanel/update-env.mjs <KEY> <VALUE>
import https from "https";
import { Buffer } from "buffer";

const HOST = "onboarding-kclc.com", PORT = 2083, USER = "onboardi";
const PASS = process.env.CPANEL_PASS || "RP2b6ez26i";
const REMOTE_PATH = "/home/onboardi/kdn-app";
const ENV_FILE = ".env";

const key = process.argv[2];
const value = process.argv[3];
if (!key || value === undefined) {
  console.error("usage: node update-env.mjs <KEY> <VALUE>");
  process.exit(1);
}

const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });
let cookies = "";
function setCookies(arr) {
  if (!arr) return;
  arr = Array.isArray(arr) ? arr : [arr];
  const m = new Map();
  cookies.split(";").map((c) => c.trim()).filter(Boolean).forEach((c) => { const [k, ...v] = c.split("="); m.set(k, v.join("=")); });
  arr.forEach((l) => { const [p] = l.split(";"); const [k, ...v] = p.split("="); m.set(k.trim(), v.join("=")); });
  cookies = [...m.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}
function req(opts, body) {
  return new Promise((res, rej) => {
    const r = https.request({ ...opts, agent, headers: { Cookie: cookies, ...(opts.headers || {}) } }, (rs) => {
      const cs = []; rs.on("data", (c) => cs.push(c));
      rs.on("end", () => { setCookies(rs.headers["set-cookie"]); res({ status: rs.statusCode, body: Buffer.concat(cs) }); });
    });
    r.on("error", rej); if (body) r.write(body); r.end();
  });
}

const lb = `user=${encodeURIComponent(USER)}&pass=${encodeURIComponent(PASS)}`;
const lr = await req({ method: "POST", hostname: HOST, port: PORT, path: "/login/?login_only=1",
  headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": lb.length } }, lb);
const sess = JSON.parse(lr.body.toString()).security_token;

// 1. Read existing .env
const getQs = new URLSearchParams({ dir: REMOTE_PATH, file: ENV_FILE }).toString();
const getR = await req({ method: "GET", hostname: HOST, port: PORT, path: `${sess}/execute/Fileman/get_file_content?${getQs}` });
const getJ = JSON.parse(getR.body.toString());
if (!getJ.data?.content) { console.error("Could not read .env:", JSON.stringify(getJ)); process.exit(1); }
const original = getJ.data.content;

// 2. Replace the line for `key`
const re = new RegExp(`^${key}=.*$`, "m");
const newLine = `${key}=${value}`;
let updated;
if (re.test(original)) {
  updated = original.replace(re, newLine);
} else {
  updated = original.trimEnd() + "\n" + newLine + "\n";
}

// Show diff
const oldLine = (original.match(re) || [""])[0];
console.log("-", oldLine);
console.log("+", newLine);

// 3. Upload back via multipart upload (overwrite=1)
const boundary = "----b" + Math.random().toString(36).slice(2);
const buf = Buffer.from(updated, "utf8");
const parts = [];
for (const [k, v] of Object.entries({ dir: REMOTE_PATH, overwrite: "1" })) {
  parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
}
parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file-1"; filename="${ENV_FILE}"\r\nContent-Type: application/octet-stream\r\n\r\n`));
parts.push(buf);
parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
const body = Buffer.concat(parts);

const upR = await req({
  method: "POST", hostname: HOST, port: PORT,
  path: `${sess}/execute/Fileman/upload_files`,
  headers: { "Content-Type": `multipart/form-data; boundary=${boundary}`, "Content-Length": body.length }
}, body);
const upJ = JSON.parse(upR.body.toString());
const u = upJ?.data?.uploads?.[0];
if (!u || u.status !== 1) { console.error("upload failed:", JSON.stringify(upJ)); process.exit(1); }
console.log(`upload ok: ${u.size}B (${u.reason || ""})`);

console.log("Done. Run `node scripts/cpanel/restart.mjs` to apply (Passenger reload).");
