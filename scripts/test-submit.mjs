// Integration test: simulates a full client onboarding submit against a running server.
// Usage: node scripts/test-submit.mjs http://localhost:3030
import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");

const baseUrl = process.argv[2] || "http://localhost:3030";

// 1. Create an invitation directly in the SQLite DB (skip admin login).
const dbPath = path.resolve(__dirname, "..", "prisma", "dev.db");
const db = new Database(dbPath);
db.exec(`
  CREATE TABLE IF NOT EXISTS Invitation (
    id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL,
    clientEmail TEXT NOT NULL, clientName TEXT,
    fees TEXT NOT NULL DEFAULT '', paymentTerms TEXT NOT NULL DEFAULT '',
    scopeOfWork TEXT NOT NULL DEFAULT '', serviceType TEXT, internalRef TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    openedAt TEXT, submittedAt TEXT
  );
  CREATE TABLE IF NOT EXISTS Submission (
    id TEXT PRIMARY KEY, invitationId TEXT UNIQUE NOT NULL,
    formData TEXT NOT NULL, signatureDataUrl TEXT NOT NULL,
    signedIp TEXT NOT NULL,
    signedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    signedHash TEXT NOT NULL, userAgent TEXT,
    agreementPdfPath TEXT, welcomeLetterPdfPath TEXT,
    termsPdfPath TEXT, declarationPdfPath TEXT
  );
  CREATE TABLE IF NOT EXISTS UploadedFile (
    id TEXT PRIMARY KEY, submissionId TEXT NOT NULL,
    category TEXT NOT NULL, originalName TEXT NOT NULL,
    storedPath TEXT NOT NULL, mimeType TEXT NOT NULL, size INTEGER NOT NULL,
    uploadedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
`);
const token = crypto.randomBytes(24).toString("base64url");
const id = "c" + Date.now().toString(36) + crypto.randomBytes(8).toString("hex");
db.prepare(`
  INSERT INTO Invitation (id, token, clientEmail, clientName, fees, paymentTerms, scopeOfWork, serviceType, internalRef, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`).run(
  id, token, "test-client@example.com", "Test Client",
  "AED 10,000", "50% upfront, 50% on delivery",
  "Drafting and review of agreements",
  "Legal consultancy", "REF-001", "pending"
);
db.close();
console.log(`[setup] invitation token: ${token.slice(0, 12)}…`);

// 2. Build the form payload. Cover the individual + PoA-yes path (most fields).
const formData = {
  legalStatus: "individual",
  individual: {
    title: "Mr.",
    fullName: "Nemanja Test",
    idNumber: "784-1990-1234567-8",
    idIssueDate: "2022-01-01",
    idExpiryDate: "2032-01-01",
    passportNumber: "P12345678",
    passportExpiryDate: "2030-01-01",
    dateOfBirth: "1990-05-01",
    nationality: "United Kingdom",
    uaeResident: "yes",
    address: "Apt 12, Marina Tower, Dubai Marina",
    cityCountry: "Dubai, UAE",
    phone: "+971500000000",
    email: "test-client@example.com",
    isPep: "no",
    pepRelation: "",
    sourceOfFunds: "Salary",
    sourceOfFundsOther: "",
    annualIncomeAed: "500,000",
    occupation: "Consultant",
    employerName: "Acme Ltd",
    employerRegNumber: "REG-555",
    employerNature: "Consulting",
    employerLocation: "Dubai, UAE",
    partnerOwnershipPct: ""
  },
  poa: { acting: "no" },
  declarations: {
    truthOfDocs: true, pep: true, beneficialOwnership: true, nominee: true,
    sanctions: true, sourceOfFunds: true, accuracyOfInstructions: true,
    noIllegalPurpose: true, authorityToInstruct: true, ongoingDuty: true,
    consentToProcess: true, consentToShare: true, dataRetention: true,
    confidentiality: true, indemnity: true, finalConfirmation: true
  },
  signerName: "Nemanja Test"
};

// Tiny PNG (1×1) for the signature data URL.
const onePxPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABXvMqOgAAAABJRU5ErkJggg==",
  "base64"
);
const signatureDataUrl = "data:image/png;base64," + onePxPng.toString("base64");

// Build a multipart FormData using the global FormData (Node 18+).
const fd = new FormData();
fd.append("formData", JSON.stringify(formData));
fd.append("signatureDataUrl", signatureDataUrl);

const dummyPdfBytes = Buffer.from(
  "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
);
const required = ["passport", "bank_ref", "utility_bill"];
for (const cat of required) {
  fd.append(`file:${cat}`, new Blob([dummyPdfBytes], { type: "application/pdf" }), `${cat}.pdf`);
}

// 3. Submit.
const t0 = Date.now();
const res = await fetch(`${baseUrl}/api/invite/${token}/submit`, {
  method: "POST",
  body: fd
});
const elapsed = Date.now() - t0;
const text = await res.text();
let parsed;
try { parsed = JSON.parse(text); } catch { parsed = text; }
console.log(`[submit] status=${res.status} elapsed=${elapsed}ms`);
console.log(`[submit] body=`, parsed);

if (!res.ok) {
  process.exit(1);
}
console.log("[submit] OK ✔");
