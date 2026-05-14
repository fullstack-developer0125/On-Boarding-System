# Kadernani & Company — Client Onboarding Portal

Invite-only legal client onboarding for **Kadernani & Company Legal Consultants Ltd** (Dubai, UAE). The firm creates a per-client invitation containing the agreed fees, payment terms, and scope of work; the client opens the link, completes a full KYC form (Individual or Company branches with repeating UBO/shareholder rows), uploads identification documents, electronically signs the engagement agreement and the 16-clause client declaration, and receives the signed pack by email. The firm receives the same pack plus the signing IP and a SHA-256 audit hash.

## Stack

- **Next.js 14** (App Router) + **TypeScript** + **Tailwind CSS**
- **Prisma** + **SQLite** (swap to Postgres by changing `DATABASE_URL` and the provider in `prisma/schema.prisma`)
- **iron-session** for admin authentication (single shared password, bcrypt-hashed)
- **Puppeteer** for HTML → PDF rendering (templates in `/templates`)
- **Handlebars** for template merge
- **Nodemailer** for SMTP delivery (works with Postmark, SES, Mailgun, Gmail, etc.)
- **AES-256-GCM** encryption at rest for every uploaded and generated file
- **signature_pad** for in-browser e-signature capture

## Features delivered

- Admin sign-in (single password, server-side bcrypt verification)
- Admin dashboard listing every invitation with status badges (pending / opened / submitted / sent)
- Create new invitation with editable **Fees**, **Payment terms**, **Scope of work**, service type, internal reference; sends an HTML invite email automatically
- Resend invitation
- Per-invitation detail page: status, signed-at timestamp, IP address, user agent, SHA-256 hash, downloads of the four generated PDFs and every uploaded ID document, plus a JSON dump of the full KYC form data
- Client invite page (mobile-first, fully responsive):
  - Read-only display of fees / payment terms / scope of work as agreed by the firm
  - Branching KYC form: **Individual** vs **Company / Partnership / Other**
  - Individual branch: title, full name, ID/Emirates ID, passport, DOB, nationality, UAE residency, address, contact, PEP yes/no, source of funds, annual gross income (AED), occupation, employer details, partner ownership, POA acting yes/no
  - Company branch: legal name, trade license, nature of business, services & products, high-risk goods, address, country of incorporation, dates, annual turnover (AED), entity type (Sole/Partnership/Free Zone/LLC/Holding/Charitable/PJSC/Other), regulatory status, branches, activity countries, contact person & designation
  - Repeating **UBO / signatory** rows (add / remove): name, role (Authorized Signatory / Manager / Shareholder / Director / Partner / Other), % ownership, address, UAE residency, ID, passport, nationality, DOB, PEP
  - Required document uploads (different list for Individual vs Company; passport, bank reference letter, utility bill always required; trade license + shareholders list for company; POA conditional)
  - 16-clause client declaration (PEP, beneficial ownership, sanctions, source of funds, data consent, indemnity, etc.) — every clause must be ticked
  - Drawn signature pad
- On submit:
  - All uploads stored encrypted at rest
  - IP, user agent, signed-at, SHA-256 hash captured
  - Four PDFs generated server-side via Puppeteer:
    1. **Engagement Agreement** (with merged fees / payment terms / scope, both signatures, audit block)
    2. **Welcome Letter** (personalised)
    3. **Terms of Services** (UAE/Dubai law, full text from existing firm document)
    4. **Signed Declaration** (16 clauses, audit block)
  - Three PDFs (Agreement, Welcome Letter, Terms) emailed to the client
  - All four PDFs + IP + audit metadata emailed to the admin inbox
  - Invitation marked `sent`

---

## Local setup

### Prerequisites

- Node.js 18.18+ (tested on Node 20)
- Windows / macOS / Linux. Puppeteer downloads its own Chromium on install (~170 MB).
- Any SMTP provider for outbound email (Postmark, SES, Mailgun, Gmail SMTP, etc.). For local
  testing, use [Mailtrap](https://mailtrap.io) or [MailHog](https://github.com/mailhog/MailHog).

### 1. Install

```bash
npm install
```

### 2. Configure environment

The fastest way is the included helper script:

```bash
node scripts/gen-env.mjs admin123
```

This writes a fully-formed `.env` with a freshly-generated bcrypt hash for the admin password
you pass on the command line, plus random session and encryption secrets. The script handles
the bcrypt-hash escaping required by Next.js's env loader (see "Caveats" below).

If you prefer to do it manually, copy `.env.example` to `.env` and:

```bash
# Admin password hash — IMPORTANT: every $ must be escaped as \$
node -e "console.log(require('bcryptjs').hashSync('your-password', 10).replace(/\\\$/g,'\\\\\$'))"

# Session secret (32 bytes hex)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# File encryption key (32 bytes hex)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste the values into `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, and `ENCRYPTION_KEY`.

Set `ADMIN_EMAIL` to the inbox that should receive every signed onboarding pack.

### 3. Initialise the database

```bash
npx prisma db push
```

This creates `prisma/dev.db` (SQLite).

### 4. Run

```bash
npm run dev
```

Visit:

- `http://localhost:3000/admin/login` — staff sign-in
- After signing in, click **+ New invitation** to create one. The invite link is printed on the
  confirmation screen and emailed to the client.
- The client opens the emailed link to start the onboarding flow.

### 5. (Optional) Replace the firm signature image

Drop a transparent-PNG signature at `templates/firm-signature.png`. The current template embeds
a stylised SVG fallback if the image is missing — replace it for a real signature.

---

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Prisma connection. Default: `file:./dev.db` (SQLite). For Postgres, use `postgresql://user:pass@host:5432/dbname` and change `provider = "postgresql"` in `prisma/schema.prisma`. |
| `APP_URL` | Public base URL of the deployment (used to build invite links). |
| `APP_NAME` / `FIRM_NAME` | Displayed in UI, emails, PDFs. |
| `ADMIN_PASSWORD_HASH` | bcrypt hash of the staff sign-in password. |
| `SESSION_SECRET` | 32-byte hex secret used by `iron-session` to sign the admin cookie. |
| `ENCRYPTION_KEY` | 32-byte hex key for AES-256-GCM encryption of every file at rest. **Never lose this — files are unrecoverable without it.** |
| `STORAGE_DIR` | Directory for encrypted files. Default `./storage`. Use a persistent volume in production. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | Outbound mail settings. |
| `ADMIN_EMAIL` | Inbox that receives every signed onboarding pack. |
| `FIRM_ADDRESS` / `FIRM_EMAIL` / `FIRM_PHONE` | Used in PDF templates. |
| `FIRM_SIGNATURE_PATH` | Path to the firm's signature image used in the engagement agreement. |

---

## Deploying to production

This app runs anywhere that supports Node 18+ with persistent disk for the `storage/` directory.

### Recommended: a single VPS or containerised deploy (DigitalOcean, Render, Fly.io, AWS Lightsail)

Puppeteer needs a Chromium binary at runtime. The default `puppeteer` package downloads one on install. On a thin Linux container, ensure the following packages are present:

```
ca-certificates fonts-liberation libasound2 libatk-bridge2.0-0 libatk1.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libexpat1 libfontconfig1 libgbm1 libgcc1 libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 libxss1 libxtst6 lsb-release wget xdg-utils
```

Build & run:

```bash
npm install --production=false
npx prisma generate
npx prisma db push
npm run build
npm start
```

### Vercel / serverless

Vercel cannot run the bundled Puppeteer binary on the standard plan. Either:

- Run the PDF generation step on a worker (a small VPS) called from Vercel, or
- Replace `puppeteer` with `puppeteer-core` + `@sparticuz/chromium` (10-line change in `src/lib/pdf.ts`), then increase the function memory to 1024 MB and `maxDuration` to 60s on Vercel.

### Switching to Postgres

In `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

Set `DATABASE_URL` to your connection string and run `npx prisma db push`. Free Postgres options include [Neon](https://neon.tech) and [Supabase](https://supabase.com).

### HTTPS

The brief requires HTTPS for all traffic and uploads. Terminate TLS at your platform's load balancer, or with Caddy / Nginx in front of the Node process. Never run the app on plain HTTP in production.

---

## Editing the templates

The four legal documents are plain HTML files in `/templates`, with `{{handlebars}}` placeholders the server fills in at PDF time. They are shipped as-is from the firm's existing Word documents. To change wording:

| File | What to edit |
|---|---|
| `templates/engagement-agreement.html` | The engagement agreement clauses — fees / payment / scope are merged at runtime from the invitation. |
| `templates/welcome-letter.html` | The personalised welcome letter copy. |
| `templates/terms-of-services.html` | The full Terms of Services (UAE/Dubai law). |
| `templates/declaration.html` | The 16-clause Client Declaration, Undertaking, and Consent. |

Available template variables (all four files):

- `{{firm.name}}`, `{{firm.address}}`, `{{firm.email}}`, `{{firm.phone}}`
- `{{client.submitterName}}`, `{{client.email}}`, `{{client.isCompany}}`
- `{{invitation.fees}}`, `{{invitation.paymentTerms}}`, `{{invitation.scopeOfWork}}`, `{{invitation.serviceType}}`, `{{invitation.internalRef}}`
- `{{signature.dataUrl}}`, `{{signature.ip}}`, `{{signature.signedAt}}`, `{{signature.hash}}`, `{{signature.userAgent}}`
- `{{today}}`
- The full submitted KYC form is available at `{{formData...}}` if you need to surface specific fields in the PDFs.

---

## Security posture

- **HTTPS only** in production (terminate at platform / proxy).
- **Files at rest** — every uploaded ID document and every generated PDF is encrypted with AES-256-GCM under `ENCRYPTION_KEY` before being written to disk. The DB stores only the encrypted filename.
- **Admin auth** — bcrypt-hashed password; signed `iron-session` cookie (httpOnly, sameSite=lax, secure in production); session expires after 8 hours.
- **CSRF** — admin POST endpoints require the session cookie, which is `sameSite=lax`. The client invite link is a single-use bearer token (24 random bytes, base64url) generated server-side.
- **Audit trail** — for each submission we record the signing IP (from `x-forwarded-for` or `x-real-ip`), the user agent, the UTC timestamp, and a SHA-256 hash of the canonicalised submission payload. The hash is included in every generated PDF and in the admin email so any later modification is detectable.
- **Single submission** — once a client has submitted, the invite link cannot be re-used.
- **Validation** — server-side Zod schema validates every field of the KYC submission, refusing the request if any required value is missing or malformed.

### Things you may still want to add for production

- Multi-admin user accounts (currently a single shared password). Add a `User` table and rework `/api/admin/login`.
- Rate limiting on `/api/admin/login` and `/invite/[token]`.
- A scheduled job to purge submissions older than your retention policy.
- Replace the in-app signature pad with a dedicated provider (DocuSign / Adobe Sign) if your professional indemnity insurer requires it. The current setup is defensible (audit hash + IP + visible signature) but not as ironclad as a third-party signing service.

---

## Project layout

```
.
├── prisma/schema.prisma            # Invitation, Submission, UploadedFile
├── src/
│   ├── app/
│   │   ├── page.tsx                # public landing
│   │   ├── admin/                  # /admin/* — staff dashboard
│   │   ├── invite/[token]/        # /invite/<token> — client form
│   │   └── api/                    # API routes (admin + client submit + file download)
│   ├── components/                 # SignaturePad, FileUpload
│   └── lib/                        # db, auth, storage, email, pdf, templates, kycSchema
├── templates/                      # 4 HTML legal documents (edit freely)
└── storage/                        # encrypted files (created at runtime, gitignored)
```

---

## Hand-off checklist

- [x] Source code in this repo
- [x] README with deployment instructions and environment variables
- [x] Engagement Agreement template (editable HTML)
- [x] Welcome Letter template (editable HTML)
- [x] Terms of Services template (editable HTML — full text from firm's existing document)
- [x] Client Declaration template (editable HTML — verbatim 16 clauses from firm's existing document)
- [x] Encrypted file storage (AES-256-GCM at rest)
- [x] HTTPS-only in production (deploy guidance)
- [x] Admin dashboard: view, download, resend
- [x] IP capture + SHA-256 audit hash + user agent + timestamp embedded in every PDF and admin email

## Out of scope for v1 (per brief)

- Cross-check of submitted details against an external database / sanctions list — skipped per client instruction.
- Conflict-check workflow, case updates portal, consultation booking, secure messaging, intake trends reporting — explicitly cut from the original 10-item feature list during scope clarification.
