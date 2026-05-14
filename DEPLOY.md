# Deploying to onboarding-kclc.com

The site is hosted on **AsuraHosting cPanel** (Phusion Passenger + Node 20).
SSH and CageFS-restricted SWC builds are unavailable, so the deploy flow is:
build locally → upload artifacts via cPanel UAPI → atomic swap → restart.

## Quick deploy

```bash
npm run deploy
```

That's it. The script in [scripts/deploy.mjs](scripts/deploy.mjs) does everything:

1. `next build` locally
2. Copies `node_modules/pdfkit/js/data/*.afm` into `.next/server/chunks/data/` (webpack bundles pdfkit but doesn't copy its runtime font files; the bundled `__dirname` resolves to the chunk dir, so the .afm files have to live there)
3. tars `.next/` → `.next.tar.gz`
4. Authenticates to cPanel UAPI (password from `CPANEL_PASS` env or default)
5. Uploads modified source files (templates + src) to keep the server tree in sync
6. Uploads `.next.tar.gz` to `/home/onboardi/`
7. Drops an `extract.sh` and schedules a one-shot cron line that swaps the new `.next/` in atomically and touches `app.js` for a Passenger reload
8. Force-kills any stale Passenger workers (the lazy reload sometimes keeps old workers serving)
9. Polls `/api/health` until all subsystems return `"ok"`

A successful run ends with `✅ Deploy complete`.

## When things go wrong

The script prints which step failed. Common modes:

- **Step 1 (build) fails** — fix it locally; the server can't help.
- **Step 5 uploads return "file does not exist for the account"** — the password rotated. Set `CPANEL_PASS=...` and re-run.
- **Step 7 (extract) times out** — read the server log: `node scripts/cpanel/fetch-log.mjs /home/onboardi/extract.log`.
- **Step 9 (health) doesn't go green** — read `node scripts/cpanel/fetch-log.mjs /home/onboardi/kdn-app/stderr.log`. If pdfkit is missing a transitive dep, the bundled-pdfkit + copied-fonts approach in step 2 should cover it; if you've changed `serverComponentsExternalPackages` in `next.config.mjs` to externalize pdfkit you'll need to also upload its `node_modules` subtree.

## Helper scripts

The full deploy is in [scripts/deploy.mjs](scripts/deploy.mjs). For one-off operations the cPanel directory has standalone tools:

| Script | Purpose |
|---|---|
| [scripts/cpanel/fetch-log.mjs](scripts/cpanel/fetch-log.mjs) `<absolute-path>` | Read a remote file (logs, source) |
| [scripts/cpanel/list.mjs](scripts/cpanel/list.mjs) `<absolute-dir>` | List a remote directory |
| [scripts/cpanel/restart.mjs](scripts/cpanel/restart.mjs) | Force-kill Passenger + touch `app.js` |
| [scripts/cpanel/upload-pdfkit.mjs](scripts/cpanel/upload-pdfkit.mjs) | Upload `node_modules/pdfkit` as a tarball (only needed if you externalize pdfkit in `next.config.mjs`) |

All of them run from the project root with `node`.

## Environment & credentials

Production env vars are set in cPanel → **Setup Node.js App** → Environment Variables. The web service reads them via Phusion Passenger. After changing them, run `node scripts/cpanel/restart.mjs` to reload workers.

---

# Legacy: Render deployment (not in use)

The original Render-based plan is preserved below for reference. We migrated to AsuraHosting cPanel because the firm already had hosting there.

---

## Render: original step-by-step

Total time: ~30–60 minutes (most of it waiting for Render to build).
Total monthly cost: **USD ~$32/month** (Web Service Standard $25 + Postgres Starter $7).
You can downgrade to **~$14/month** by using Standard → Starter ($7) for the web service if Puppeteer fits in 512 MB (works for low traffic).

---

## Prerequisites — what you need to have in hand

| Item | Where to get it |
|---|---|
| GitHub account (free) | https://github.com/signup |
| Render account (free signup) | https://render.com — sign in with GitHub |
| GoDaddy DNS access | Existing — for the DNS change at the end |
| SMTP credentials (e.g. Postmark) | https://postmarkapp.com — $10/mo or 100 emails/mo free |
| 32-byte encryption key | Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| Admin password hash | Run `node scripts/gen-env.mjs <password>` and copy `Hash (escaped for .env)` line |

---

## Step 1 — Push the code to GitHub

> **Note** — the initial commit has already been made and lives at `C:\temp\kdn-git\` on this machine. The `E:\` drive in this environment refused git's atomic-rename operations, so the `.git` directory is held outside the project. Everything still works — git just needs `GIT_DIR` and `GIT_WORK_TREE` set when you run commands. The commands below assume you are continuing from this state.

Open Git Bash (or any shell) and run:

```bash
export GIT_DIR=/c/temp/kdn-git
export GIT_WORK_TREE='/e/Web Project/Automation'

# Verify the commit is there
git log --oneline
# → f8393d9 Initial commit: Kadernani onboarding portal

# 1. Create a NEW PRIVATE repository on GitHub at https://github.com/new
#    Suggested name: kadernani-onboarding
#    Important: do NOT initialize it with README/license/.gitignore — leave it empty

# 2. Add it as the remote and push
git remote add origin https://github.com/<your-github-username>/kadernani-onboarding.git
git push -u origin main
```

GitHub will ask for authentication on first push. The recommended way is a Personal Access Token (PAT):

1. Go to https://github.com/settings/tokens?type=beta — **Generate new token (fine-grained)**
2. Give it access to *only* the `kadernani-onboarding` repository
3. Permissions: **Repository → Contents → Read and write**, **Metadata → Read**
4. Copy the token, paste it as the password when git prompts

> **Future commits** — every time you change code, run from the project folder:
> ```bash
> export GIT_DIR=/c/temp/kdn-git
> export GIT_WORK_TREE='/e/Web Project/Automation'
> git add .
> git commit -m "your message"
> git push
> ```
> Render will auto-deploy on each push.

If you want the standard layout back (so VS Code / GitHub Desktop / GUI tools recognise the project), simply delete `E:\Web Project\Automation` after pushing and `git clone` it back from GitHub into a path without spaces (e.g. `C:\Projects\kadernani-onboarding`). The clone will create a regular `.git` folder inside the repo.

If you have never used git before on this machine, also configure your identity once:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

---

## Step 2 — Deploy with Render Blueprint

1. Open https://dashboard.render.com/blueprints
2. Click **New Blueprint Instance**
3. Select your GitHub repository (you may need to grant Render access on first use)
4. Render reads `render.yaml` and proposes the stack:
   - **kadernani-onboarding** — Web Service (Docker, Frankfurt, Standard plan)
   - **kadernani-db** — PostgreSQL (Starter, Frankfurt)
   - **kadernani-storage** — 10 GB persistent disk
5. Click **Apply**.

The first build takes 8–12 minutes (Chromium installation in the Docker image). You can watch the live build log on the service page.

After the build completes, the service starts and Render gives you a URL like
`https://kadernani-onboarding.onrender.com` — note this for testing.

---

## Step 3 — Set the secret environment variables

The Blueprint left a few secrets blank because they should never live in git. Set them in the Render dashboard, under your **kadernani-onboarding** service → **Environment** tab → **Edit**.

| Variable | Value |
|---|---|
| `APP_URL` | `https://onboarding-kclc.com` |
| `ADMIN_PASSWORD_HASH` | bcrypt hash with `$` escaped as `\$` (use `scripts/gen-env.mjs`) |
| `ENCRYPTION_KEY` | 64-hex-char AES key (generate with `crypto.randomBytes(32)`) |
| `SMTP_HOST` | e.g. `smtp.postmarkapp.com` |
| `SMTP_PORT` | `587` (or `465` for TLS) |
| `SMTP_USER` | from your SMTP provider |
| `SMTP_PASS` | from your SMTP provider |
| `SMTP_FROM` | `onboarding@onboarding-kclc.com` |
| `ADMIN_EMAIL` | the firm inbox that receives every signed pack |
| `FIRM_EMAIL` | shown in PDFs and emails |
| `FIRM_PHONE` | shown in PDFs and emails (optional) |

**⚠️ ENCRYPTION_KEY** — write this down somewhere safe (password manager). If you lose it, every encrypted client file becomes unrecoverable.

After saving, click **Manual Deploy → Deploy latest commit** to restart the service with the new environment.

---

## Step 4 — Test the temporary Render URL

Open `https://kadernani-onboarding.onrender.com/admin/login` and sign in with the password you used in Step 3.

Walk through the full flow:
1. Create a test invitation
2. Open the invite link in another browser / incognito
3. Fill in a sample KYC, upload three small files, tick all 16 declarations, sign and submit
4. Wait ~15 seconds for the four PDFs to be generated
5. Verify the email arrives at `ADMIN_EMAIL` with the four PDFs attached and the signer IP recorded

If anything fails, check the Render logs (Service → **Logs** tab).

---

## Step 5 — Point onboarding-kclc.com at Render

Once you are happy with the test, attach the real domain.

### 5.1 — Add the custom domain on Render

1. On the service page, go to **Settings → Custom Domains → Add Custom Domain**
2. Enter `onboarding-kclc.com` (and optionally `www.onboarding-kclc.com`)
3. Render shows you DNS records to add — typically:
   - For the root: an `ALIAS`/`ANAME` record (or 4 A records) pointing to Render
   - For `www`: a `CNAME` to `kadernani-onboarding.onrender.com`

### 5.2 — Update DNS at GoDaddy

1. Sign in at https://dcc.godaddy.com/control/portfolio
2. Open the DNS settings for `onboarding-kclc.com`
3. **DELETE** any existing `A`/`CNAME` records pointing to InMotion (e.g. `216.194.168.128`)
4. **ADD** the records Render gave you in step 5.1
5. Save changes

### 5.3 — Wait for DNS + SSL

DNS propagation: 5–60 minutes typically.
Render auto-issues a Let's Encrypt SSL certificate the moment DNS resolves. You will see a green tick and the URL becomes `https://onboarding-kclc.com`.

---

## Step 6 — Final checks

| Check | How |
|---|---|
| Site loads at `https://onboarding-kclc.com` | Open in browser |
| HTTPS certificate valid (no warning) | Padlock icon in browser |
| Admin sign-in works | `/admin/login` → enter password |
| Invitation email delivers | Create invitation, check inbox |
| Signed pack delivers | Complete a test submission, check both client + admin inbox |
| Audit trail recorded | Open the invitation in admin → see IP and SHA-256 hash |
| Files persist after restart | Render → service → Restart → re-open the same admin record → files still there |

---

## Day-2 operations

### Updating the app
Push to `main` on GitHub. Render auto-builds and zero-downtime deploys.

### Backups
Render Postgres takes daily automated backups on Starter plan and above. Restore via dashboard.

### Rotating the admin password
1. Locally: `node scripts/gen-env.mjs <new-password>`, copy the escaped hash
2. On Render: Service → Environment → update `ADMIN_PASSWORD_HASH` → save → service auto-redeploys

### Rotating SMTP / encryption key
- SMTP: just update env vars, no migration needed
- **ENCRYPTION_KEY** — never rotate without a re-encryption job for existing files. New files use the new key, old files become unreadable. Keep a single key for life of the system unless you have a procedure to re-encrypt the disk.

### Scaling up
If invitation volume grows, upgrade the web service plan in Render (Standard → Pro for 4 GB RAM). No code change needed.

---

## Cost summary

| Component | Plan | Monthly |
|---|---|---|
| Render Web Service | Standard (2 GB RAM) | $25 |
| Render PostgreSQL | Starter | $7 |
| Render Disk (10 GB) | included | $0 |
| Postmark SMTP | Free tier (100 emails) or $10 for 10k | $0–$10 |
| Domain (already owned) | GoDaddy | (existing) |
| **Total** | | **$32–$42** |

A leaner setup is possible (~$14): Web Starter ($7) + Postgres Starter ($7). It works for low traffic; Puppeteer may be tight at 512 MB during peak.

---

## Recovery / rollback

If a deploy goes wrong:
- Render → Service → **Manual Deploy → Rollback to a previous deploy** — instant rollback to the last good build.

If the database needs to be reset:
- Render → Database → **Restore** to a backup point.

If the persistent disk fails (extremely rare):
- All client packs are also emailed to the admin inbox, so the firm holds an off-system copy by design.
