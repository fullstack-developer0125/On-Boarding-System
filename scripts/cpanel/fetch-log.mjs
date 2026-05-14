#!/usr/bin/env node
// Fetch a file from the cPanel server (no SSH).
// Usage: node scripts/cpanel-fetch-log.mjs /home/onboardi/deploy-now.log

import https from "https";
import { Buffer } from "buffer";

const HOST = "onboarding-kclc.com";
const PORT = 2083;
const USER = "onboardi";
const PASS = process.env.CPANEL_PASS || "RP2b6ez26i";

const target = process.argv[2];
if (!target) { console.error("usage: node scripts/cpanel-fetch-log.mjs /absolute/path"); process.exit(1); }

const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });
let cookies = "";

function setCookies(setCookieArr) {
  if (!setCookieArr) return;
  const arr = Array.isArray(setCookieArr) ? setCookieArr : [setCookieArr];
  const map = new Map();
  cookies.split(";").map((c) => c.trim()).filter(Boolean).forEach((c) => {
    const [k, ...v] = c.split("="); map.set(k, v.join("="));
  });
  arr.forEach((line) => {
    const [pair] = line.split(";");
    const [k, ...v] = pair.split("=");
    map.set(k.trim(), v.join("="));
  });
  cookies = [...map.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function request({ method = "GET", url, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = {
      method, hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search,
      agent, headers: { Cookie: cookies, "User-Agent": "claude-fetch/1.0", ...headers }
    };
    const req = https.request(opts, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => { setCookies(res.headers["set-cookie"]); resolve({ status: res.statusCode, body: Buffer.concat(chunks) }); });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

const dir = target.substring(0, target.lastIndexOf("/"));
const file = target.substring(target.lastIndexOf("/") + 1);

const loginBody = `user=${encodeURIComponent(USER)}&pass=${encodeURIComponent(PASS)}`;
const loginRes = await request({ method: "POST", url: `https://${HOST}:${PORT}/login/?login_only=1`,
  headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": loginBody.length }, body: loginBody });
const sess = JSON.parse(loginRes.body.toString("utf8")).security_token;

const qs = new URLSearchParams({ dir, file }).toString();
const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/get_file_content?${qs}` });
const j = JSON.parse(res.body.toString("utf8"));
process.stdout.write(j?.data?.content || JSON.stringify(j, null, 2));
