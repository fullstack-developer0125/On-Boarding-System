#!/usr/bin/env node
import https from "https";
import { Buffer } from "buffer";

const HOST = "onboarding-kclc.com", PORT = 2083, USER = "onboardi", PASS = process.env.CPANEL_PASS || "RP2b6ez26i";
const dir = process.argv[2];
if (!dir) { console.error("usage: node cpanel-list.mjs <abs-dir>"); process.exit(1); }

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

const qs = new URLSearchParams({ dir, include_mime: "0", show_hidden: "1" }).toString();
const r = await req({ method: "GET", hostname: HOST, port: PORT, path: `${sess}/execute/Fileman/list_files?${qs}` });
const j = JSON.parse(r.body.toString());
if (j.errors) { console.log("errors:", j.errors); process.exit(1); }
(j.data || []).forEach((x) => console.log(`${x.type[0]} ${x.humansize.padEnd(10)} ${x.file}`));
console.log(`(${(j.data || []).length} entries)`);
