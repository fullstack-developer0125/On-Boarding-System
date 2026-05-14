// DB layer: uses better-sqlite3 when DATABASE_URL starts with "file:", mysql2 otherwise.
// The mysql2 path is required for CloudLinux/CageFS hosts where Prisma's futures-timer panics.
import crypto from "crypto";

const DATABASE_URL = process.env.DATABASE_URL || "file:./prisma/dev.db";
const USE_SQLITE = DATABASE_URL.startsWith("file:");

function newId() {
  return "c" + Date.now().toString(36) + crypto.randomBytes(8).toString("hex");
}

/* ─────── Types ─────── */

export type Invitation = {
  id: string;
  token: string;
  clientEmail: string;
  clientName: string | null;
  fees: string;
  paymentTerms: string;
  scopeOfWork: string;
  serviceType: string | null;
  internalRef: string | null;
  firmContactName: string | null;
  firmContactPhone: string | null;
  firmContactEmail: string | null;
  status: string;
  createdAt: Date;
  openedAt: Date | null;
  submittedAt: Date | null;
};

export type Submission = {
  id: string;
  invitationId: string;
  formData: string;
  signatureDataUrl: string;
  signedIp: string;
  signedAt: Date;
  signedHash: string;
  userAgent: string | null;
  agreementPdfPath: string | null;
  welcomeLetterPdfPath: string | null;
  termsPdfPath: string | null;
  declarationPdfPath: string | null;
  kycStatus: string;
  riskRating: string | null;
  riskRationale: string | null;
  kycReviewedAt: Date | null;
  kycNotes: string | null;
  screeningResult: string | null;
};

export type UploadedFile = {
  id: string;
  submissionId: string;
  category: string;
  originalName: string;
  storedPath: string;
  mimeType: string;
  size: number;
  uploadedAt: Date;
  reviewStatus: string;
  rejectionReason: string | null;
  reviewedAt: Date | null;
};

/* ─────── SQLite backend ─────── */

function makeSqliteDb() {
  const requireDynamic = eval("require");
  const BetterSqlite3 = requireDynamic("better-sqlite3");
  const path = requireDynamic("path") as typeof import("path");
  const dbPath = DATABASE_URL.slice(5); // strip "file:"
  const resolved = path.resolve(process.cwd(), dbPath);
  const sqlite = new BetterSqlite3(resolved) as import("better-sqlite3").Database;

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS Invitation (
      id TEXT PRIMARY KEY,
      token TEXT UNIQUE NOT NULL,
      clientEmail TEXT NOT NULL,
      clientName TEXT,
      fees TEXT NOT NULL DEFAULT '',
      paymentTerms TEXT NOT NULL DEFAULT '',
      scopeOfWork TEXT NOT NULL DEFAULT '',
      serviceType TEXT,
      internalRef TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      openedAt TEXT,
      submittedAt TEXT
    );
    CREATE TABLE IF NOT EXISTS Submission (
      id TEXT PRIMARY KEY,
      invitationId TEXT UNIQUE NOT NULL,
      formData TEXT NOT NULL,
      signatureDataUrl TEXT NOT NULL,
      signedIp TEXT NOT NULL,
      signedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      signedHash TEXT NOT NULL,
      userAgent TEXT,
      agreementPdfPath TEXT,
      welcomeLetterPdfPath TEXT,
      termsPdfPath TEXT,
      declarationPdfPath TEXT,
      FOREIGN KEY (invitationId) REFERENCES Invitation(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS UploadedFile (
      id TEXT PRIMARY KEY,
      submissionId TEXT NOT NULL,
      category TEXT NOT NULL,
      originalName TEXT NOT NULL,
      storedPath TEXT NOT NULL,
      mimeType TEXT NOT NULL,
      size INTEGER NOT NULL,
      uploadedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      FOREIGN KEY (submissionId) REFERENCES Submission(id) ON DELETE CASCADE
    );
  `);

  // Idempotent column adds for review workflow
  const sqliteAddCol = (table: string, col: string, def: string) => {
    try { sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`); } catch {}
  };
  sqliteAddCol("Invitation", "firmContactName", "TEXT");
  sqliteAddCol("Invitation", "firmContactPhone", "TEXT");
  sqliteAddCol("Invitation", "firmContactEmail", "TEXT");
  sqliteAddCol("UploadedFile", "reviewStatus", "TEXT NOT NULL DEFAULT 'pending'");
  sqliteAddCol("UploadedFile", "rejectionReason", "TEXT");
  sqliteAddCol("UploadedFile", "reviewedAt", "TEXT");
  sqliteAddCol("Submission", "kycStatus", "TEXT NOT NULL DEFAULT 'submitted'");
  sqliteAddCol("Submission", "riskRating", "TEXT");
  sqliteAddCol("Submission", "riskRationale", "TEXT");
  sqliteAddCol("Submission", "kycReviewedAt", "TEXT");
  sqliteAddCol("Submission", "kycNotes", "TEXT");
  sqliteAddCol("Submission", "screeningResult", "TEXT");

  function toInv(r: any): Invitation {
    return {
      ...r,
      createdAt: new Date(r.createdAt),
      openedAt: r.openedAt ? new Date(r.openedAt) : null,
      submittedAt: r.submittedAt ? new Date(r.submittedAt) : null
    };
  }
  function toSub(r: any): Submission {
    return {
      ...r,
      signedAt: new Date(r.signedAt),
      kycStatus: r.kycStatus || "submitted",
      riskRating: r.riskRating ?? null,
      riskRationale: r.riskRationale ?? null,
      kycReviewedAt: r.kycReviewedAt ? new Date(r.kycReviewedAt) : null,
      kycNotes: r.kycNotes ?? null,
      screeningResult: r.screeningResult ?? null
    };
  }
  function toFile(r: any): UploadedFile {
    return {
      ...r,
      uploadedAt: new Date(r.uploadedAt),
      reviewStatus: r.reviewStatus || "pending",
      rejectionReason: r.rejectionReason ?? null,
      reviewedAt: r.reviewedAt ? new Date(r.reviewedAt) : null
    };
  }

  return {
    invitation: {
      async create(data: {
        clientEmail: string; clientName?: string | null; fees: string;
        paymentTerms: string; scopeOfWork: string; serviceType?: string | null;
        internalRef?: string | null; status?: string; token: string;
        firmContactName?: string | null; firmContactPhone?: string | null; firmContactEmail?: string | null;
      }): Promise<Invitation> {
        const id = newId();
        sqlite.prepare(`
          INSERT INTO Invitation (id, token, clientEmail, clientName, fees, paymentTerms, scopeOfWork, serviceType, internalRef, status, firmContactName, firmContactPhone, firmContactEmail)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id, data.token, data.clientEmail, data.clientName ?? null, data.fees,
               data.paymentTerms, data.scopeOfWork, data.serviceType ?? null,
               data.internalRef ?? null, data.status ?? "pending",
               data.firmContactName ?? null, data.firmContactPhone ?? null, data.firmContactEmail ?? null);
        return toInv(sqlite.prepare("SELECT * FROM Invitation WHERE id = ?").get(id));
      },

      async findById(id: string): Promise<Invitation | null> {
        const r = sqlite.prepare("SELECT * FROM Invitation WHERE id = ? LIMIT 1").get(id) as any;
        return r ? toInv(r) : null;
      },

      async findByToken(token: string): Promise<Invitation | null> {
        const r = sqlite.prepare("SELECT * FROM Invitation WHERE token = ? LIMIT 1").get(token) as any;
        return r ? toInv(r) : null;
      },

      async update(id: string, data: Partial<Pick<Invitation, "status" | "openedAt" | "submittedAt">>): Promise<void> {
        const sets: string[] = [];
        const params: any[] = [];
        if (data.status !== undefined) { sets.push("status = ?"); params.push(data.status); }
        if (data.openedAt !== undefined) { sets.push("openedAt = ?"); params.push(data.openedAt ? new Date(data.openedAt).toISOString() : null); }
        if (data.submittedAt !== undefined) { sets.push("submittedAt = ?"); params.push(data.submittedAt ? new Date(data.submittedAt).toISOString() : null); }
        if (!sets.length) return;
        params.push(id);
        sqlite.prepare(`UPDATE Invitation SET ${sets.join(", ")} WHERE id = ?`).run(...params);
      },

      async listAllWithSubmission(): Promise<Array<Invitation & { submission: (Pick<Submission, "id" | "signedAt" | "signedIp"> & { kycStatus: string }) | null }>> {
        const rows = sqlite.prepare(`
          SELECT i.*, s.id AS sub_id, s.signedAt AS sub_signedAt, s.signedIp AS sub_signedIp, s.kycStatus AS sub_kycStatus
          FROM Invitation i
          LEFT JOIN Submission s ON s.invitationId = i.id
          ORDER BY i.createdAt DESC
        `).all() as any[];
        return rows.map((r) => ({
          ...toInv(r),
          submission: r.sub_id ? { id: r.sub_id, signedAt: new Date(r.sub_signedAt), signedIp: r.sub_signedIp, kycStatus: r.sub_kycStatus || "submitted" } : null
        }));
      },

      async findWithSubmissionAndFiles(id: string): Promise<(Invitation & { submission: (Submission & { files: UploadedFile[] }) | null }) | null> {
        const inv = sqlite.prepare("SELECT * FROM Invitation WHERE id = ? LIMIT 1").get(id) as any;
        if (!inv) return null;
        const subRow = sqlite.prepare("SELECT * FROM Submission WHERE invitationId = ? LIMIT 1").get(id) as any;
        let submission: (Submission & { files: UploadedFile[] }) | null = null;
        if (subRow) {
          const files = (sqlite.prepare("SELECT * FROM UploadedFile WHERE submissionId = ? ORDER BY uploadedAt ASC").all(subRow.id) as any[]).map(toFile);
          submission = { ...toSub(subRow), files };
        }
        return { ...toInv(inv), submission };
      },

      async findWithSubmissionAndFilesBySubmissionId(submissionId: string): Promise<(Invitation & { submission: Submission & { files: UploadedFile[] } }) | null> {
        const subRow = sqlite.prepare("SELECT * FROM Submission WHERE id = ? LIMIT 1").get(submissionId) as any;
        if (!subRow) return null;
        const inv = sqlite.prepare("SELECT * FROM Invitation WHERE id = ? LIMIT 1").get(subRow.invitationId) as any;
        if (!inv) return null;
        const files = (sqlite.prepare("SELECT * FROM UploadedFile WHERE submissionId = ? ORDER BY uploadedAt ASC").all(subRow.id) as any[]).map(toFile);
        return { ...toInv(inv), submission: { ...toSub(subRow), files } };
      },

      async deleteById(id: string): Promise<void> {
        const txn = sqlite.transaction(() => {
          const subs = sqlite.prepare("SELECT id FROM Submission WHERE invitationId = ?").all(id) as Array<{ id: string }>;
          for (const s of subs) {
            sqlite.prepare("DELETE FROM UploadedFile WHERE submissionId = ?").run(s.id);
          }
          sqlite.prepare("DELETE FROM Submission WHERE invitationId = ?").run(id);
          sqlite.prepare("DELETE FROM Invitation WHERE id = ?").run(id);
        });
        txn();
      }
    },

    submission: {
      async createWithFilesAndUpdateInvitation(args: {
        id: string; invitationId: string; formData: string; signatureDataUrl: string;
        signedIp: string; signedAt: Date; signedHash: string; userAgent: string | null;
        agreementPdfPath: string; welcomeLetterPdfPath: string; termsPdfPath: string;
        declarationPdfPath: string;
        files: Array<{ category: string; originalName: string; storedPath: string; mimeType: string; size: number }>;
      }): Promise<void> {
        const txn = sqlite.transaction(() => {
          sqlite.prepare(`
            INSERT INTO Submission (id, invitationId, formData, signatureDataUrl, signedIp, signedAt, signedHash, userAgent,
              agreementPdfPath, welcomeLetterPdfPath, termsPdfPath, declarationPdfPath)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(args.id, args.invitationId, args.formData, args.signatureDataUrl,
                 args.signedIp, args.signedAt.toISOString(), args.signedHash, args.userAgent,
                 args.agreementPdfPath, args.welcomeLetterPdfPath, args.termsPdfPath, args.declarationPdfPath);
          for (const f of args.files) {
            sqlite.prepare(`
              INSERT INTO UploadedFile (id, submissionId, category, originalName, storedPath, mimeType, size)
              VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run(newId(), args.id, f.category, f.originalName, f.storedPath, f.mimeType, f.size);
          }
          sqlite.prepare("UPDATE Invitation SET status = 'submitted', submittedAt = ? WHERE id = ?")
            .run(args.signedAt.toISOString(), args.invitationId);
        });
        txn();
      }
    },

    files: {
      async existsByStoredPath(storedPath: string): Promise<boolean> {
        const r1 = sqlite.prepare("SELECT 1 FROM UploadedFile WHERE storedPath = ? LIMIT 1").get(storedPath);
        if (r1) return true;
        const r2 = sqlite.prepare(`
          SELECT 1 FROM Submission WHERE
            agreementPdfPath = ? OR welcomeLetterPdfPath = ? OR termsPdfPath = ? OR declarationPdfPath = ?
          LIMIT 1
        `).get(storedPath, storedPath, storedPath, storedPath);
        return Boolean(r2);
      },
      async findById(id: string): Promise<UploadedFile | null> {
        const r = sqlite.prepare("SELECT * FROM UploadedFile WHERE id = ? LIMIT 1").get(id) as any;
        return r ? toFile(r) : null;
      },
      async review(id: string, status: "approved" | "rejected", reason?: string | null): Promise<void> {
        sqlite.prepare("UPDATE UploadedFile SET reviewStatus = ?, rejectionReason = ?, reviewedAt = ? WHERE id = ?")
          .run(status, status === "rejected" ? (reason || null) : null, new Date().toISOString(), id);
      },
      async replace(id: string, data: { originalName: string; storedPath: string; mimeType: string; size: number }): Promise<void> {
        sqlite.prepare(`UPDATE UploadedFile SET
          originalName = ?, storedPath = ?, mimeType = ?, size = ?,
          reviewStatus = 'pending', rejectionReason = NULL, reviewedAt = NULL,
          uploadedAt = ?
          WHERE id = ?`).run(data.originalName, data.storedPath, data.mimeType, data.size, new Date().toISOString(), id);
      }
    },

    submissionReview: {
      async setKyc(submissionId: string, kycStatus: string, notes?: string | null): Promise<void> {
        sqlite.prepare("UPDATE Submission SET kycStatus = ?, kycNotes = ?, kycReviewedAt = ? WHERE id = ?")
          .run(kycStatus, notes ?? null, new Date().toISOString(), submissionId);
      },
      async setRisk(submissionId: string, rating: string, rationale: string): Promise<void> {
        sqlite.prepare("UPDATE Submission SET riskRating = ?, riskRationale = ? WHERE id = ?")
          .run(rating, rationale, submissionId);
      },
      async setScreening(submissionId: string, json: string): Promise<void> {
        sqlite.prepare("UPDATE Submission SET screeningResult = ? WHERE id = ?").run(json, submissionId);
      }
    }
  };
}

/* ─────── MySQL backend ─────── */

function makeMysqlDb() {
  const mysql = require("mysql2/promise") as typeof import("mysql2/promise");

  let pool: import("mysql2/promise").Pool | null = null;
  let initPromise: Promise<void> | null = null;

  function getPool() {
    if (pool) return pool;
    pool = mysql.createPool({
      uri: DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      namedPlaceholders: true,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000
    });
    return pool;
  }

  async function ensureSchema() {
    const p = getPool();
    await p.query(`CREATE TABLE IF NOT EXISTS Invitation (
      id VARCHAR(64) PRIMARY KEY,
      token VARCHAR(64) UNIQUE NOT NULL,
      clientEmail VARCHAR(255) NOT NULL,
      clientName VARCHAR(255) NULL,
      fees TEXT NOT NULL,
      paymentTerms TEXT NOT NULL,
      scopeOfWork TEXT NOT NULL,
      serviceType VARCHAR(255) NULL,
      internalRef VARCHAR(255) NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'pending',
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      openedAt DATETIME(3) NULL,
      submittedAt DATETIME(3) NULL,
      INDEX idx_status_created (status, createdAt)
    ) ENGINE=InnoDB CHARACTER SET utf8mb4`);
    await p.query(`CREATE TABLE IF NOT EXISTS Submission (
      id VARCHAR(64) PRIMARY KEY,
      invitationId VARCHAR(64) UNIQUE NOT NULL,
      formData LONGTEXT NOT NULL,
      signatureDataUrl LONGTEXT NOT NULL,
      signedIp VARCHAR(64) NOT NULL,
      signedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      signedHash VARCHAR(128) NOT NULL,
      userAgent TEXT NULL,
      agreementPdfPath VARCHAR(255) NULL,
      welcomeLetterPdfPath VARCHAR(255) NULL,
      termsPdfPath VARCHAR(255) NULL,
      declarationPdfPath VARCHAR(255) NULL,
      CONSTRAINT fk_sub_invitation FOREIGN KEY (invitationId)
        REFERENCES Invitation(id) ON DELETE CASCADE
    ) ENGINE=InnoDB CHARACTER SET utf8mb4`);
    await p.query(`CREATE TABLE IF NOT EXISTS UploadedFile (
      id VARCHAR(64) PRIMARY KEY,
      submissionId VARCHAR(64) NOT NULL,
      category VARCHAR(64) NOT NULL,
      originalName VARCHAR(255) NOT NULL,
      storedPath VARCHAR(255) NOT NULL,
      mimeType VARCHAR(128) NOT NULL,
      size INT NOT NULL,
      uploadedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_submission (submissionId),
      CONSTRAINT fk_file_submission FOREIGN KEY (submissionId)
        REFERENCES Submission(id) ON DELETE CASCADE
    ) ENGINE=InnoDB CHARACTER SET utf8mb4`);

    // Idempotent column adds (review workflow). MySQL has no IF NOT EXISTS for ADD COLUMN.
    const safeAlter = async (sql: string) => {
      try { await p.query(sql); } catch (e: any) {
        if (!/Duplicate column/i.test(e?.message || "")) throw e;
      }
    };
    await safeAlter(`ALTER TABLE Invitation ADD COLUMN firmContactName VARCHAR(255) NULL`);
    await safeAlter(`ALTER TABLE Invitation ADD COLUMN firmContactPhone VARCHAR(64) NULL`);
    await safeAlter(`ALTER TABLE Invitation ADD COLUMN firmContactEmail VARCHAR(255) NULL`);
    await safeAlter(`ALTER TABLE UploadedFile ADD COLUMN reviewStatus VARCHAR(16) NOT NULL DEFAULT 'pending'`);
    await safeAlter(`ALTER TABLE UploadedFile ADD COLUMN rejectionReason TEXT NULL`);
    await safeAlter(`ALTER TABLE UploadedFile ADD COLUMN reviewedAt DATETIME(3) NULL`);
    await safeAlter(`ALTER TABLE Submission ADD COLUMN kycStatus VARCHAR(32) NOT NULL DEFAULT 'submitted'`);
    await safeAlter(`ALTER TABLE Submission ADD COLUMN riskRating VARCHAR(16) NULL`);
    await safeAlter(`ALTER TABLE Submission ADD COLUMN riskRationale TEXT NULL`);
    await safeAlter(`ALTER TABLE Submission ADD COLUMN kycReviewedAt DATETIME(3) NULL`);
    await safeAlter(`ALTER TABLE Submission ADD COLUMN kycNotes TEXT NULL`);
    await safeAlter(`ALTER TABLE Submission ADD COLUMN screeningResult LONGTEXT NULL`);
  }

  async function ready() {
    if (!initPromise) initPromise = ensureSchema();
    await initPromise;
  }

  function rowToDate<T extends Record<string, any>>(row: T, fields: (keyof T)[]): T {
    for (const f of fields) {
      const v: any = row[f];
      if (v && !(v instanceof Date)) (row as any)[f] = new Date(v);
    }
    return row;
  }
  function toDate(v: Date | string | undefined | null) {
    if (v == null) return null;
    return v instanceof Date ? v : new Date(v);
  }

  const INV_DATES: (keyof Invitation)[] = ["createdAt", "openedAt", "submittedAt"];
  const SUB_DATES: (keyof Submission)[] = ["signedAt"];
  const FILE_DATES: (keyof UploadedFile)[] = ["uploadedAt"];

  type RowDataPacket = import("mysql2/promise").RowDataPacket;

  return {
    invitation: {
      async create(data: {
        clientEmail: string; clientName?: string | null; fees: string;
        paymentTerms: string; scopeOfWork: string; serviceType?: string | null;
        internalRef?: string | null; status?: string; token: string;
        firmContactName?: string | null; firmContactPhone?: string | null; firmContactEmail?: string | null;
      }): Promise<Invitation> {
        await ready();
        const id = newId();
        await getPool().execute(
          `INSERT INTO Invitation (id, token, clientEmail, clientName, fees, paymentTerms, scopeOfWork, serviceType, internalRef, status, firmContactName, firmContactPhone, firmContactEmail)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, data.token, data.clientEmail, data.clientName ?? null, data.fees,
           data.paymentTerms, data.scopeOfWork, data.serviceType ?? null,
           data.internalRef ?? null, data.status ?? "pending",
           data.firmContactName ?? null, data.firmContactPhone ?? null, data.firmContactEmail ?? null]
        );
        const inv = await this.findById(id);
        if (!inv) throw new Error("create failed");
        return inv;
      },

      async findById(id: string): Promise<Invitation | null> {
        await ready();
        const [rows] = await getPool().execute<RowDataPacket[]>("SELECT * FROM Invitation WHERE id = ? LIMIT 1", [id]);
        const r = rows[0]; return r ? rowToDate<Invitation>(r as any, INV_DATES) : null;
      },

      async findByToken(token: string): Promise<Invitation | null> {
        await ready();
        const [rows] = await getPool().execute<RowDataPacket[]>("SELECT * FROM Invitation WHERE token = ? LIMIT 1", [token]);
        const r = rows[0]; return r ? rowToDate<Invitation>(r as any, INV_DATES) : null;
      },

      async update(id: string, data: Partial<Pick<Invitation, "status" | "openedAt" | "submittedAt">>): Promise<void> {
        await ready();
        const sets: string[] = []; const params: any[] = [];
        if (data.status !== undefined) { sets.push("status = ?"); params.push(data.status); }
        if (data.openedAt !== undefined) { sets.push("openedAt = ?"); params.push(toDate(data.openedAt)); }
        if (data.submittedAt !== undefined) { sets.push("submittedAt = ?"); params.push(toDate(data.submittedAt)); }
        if (!sets.length) return;
        params.push(id);
        await getPool().execute(`UPDATE Invitation SET ${sets.join(", ")} WHERE id = ?`, params);
      },

      async listAllWithSubmission(): Promise<Array<Invitation & { submission: (Pick<Submission, "id" | "signedAt" | "signedIp"> & { kycStatus: string }) | null }>> {
        await ready();
        const [rows] = await getPool().execute<RowDataPacket[]>(
          `SELECT i.*, s.id AS sub_id, s.signedAt AS sub_signedAt, s.signedIp AS sub_signedIp, s.kycStatus AS sub_kycStatus
           FROM Invitation i LEFT JOIN Submission s ON s.invitationId = i.id
           ORDER BY i.createdAt DESC`
        );
        return (rows as any[]).map((r) => {
          const inv = rowToDate<Invitation>(r, INV_DATES);
          return { ...inv, submission: r.sub_id ? { id: r.sub_id, signedAt: r.sub_signedAt ? new Date(r.sub_signedAt) : new Date(), signedIp: r.sub_signedIp || "", kycStatus: r.sub_kycStatus || "submitted" } : null };
        });
      },

      async findWithSubmissionAndFiles(id: string): Promise<(Invitation & { submission: (Submission & { files: UploadedFile[] }) | null }) | null> {
        await ready();
        const inv = await this.findById(id);
        if (!inv) return null;
        const [subRows] = await getPool().execute<RowDataPacket[]>("SELECT * FROM Submission WHERE invitationId = ? LIMIT 1", [id]);
        let sub: (Submission & { files: UploadedFile[] }) | null = null;
        if (subRows[0]) {
          const submission = rowToDate<Submission>(subRows[0] as any, SUB_DATES);
          const [fileRows] = await getPool().execute<RowDataPacket[]>("SELECT * FROM UploadedFile WHERE submissionId = ? ORDER BY uploadedAt ASC", [submission.id]);
          sub = { ...submission, files: (fileRows as any[]).map((f) => rowToDate<UploadedFile>(f, FILE_DATES)) };
        }
        return { ...inv, submission: sub };
      },

      async findWithSubmissionAndFilesBySubmissionId(submissionId: string): Promise<(Invitation & { submission: Submission & { files: UploadedFile[] } }) | null> {
        await ready();
        const [subRows] = await getPool().execute<RowDataPacket[]>("SELECT * FROM Submission WHERE id = ? LIMIT 1", [submissionId]);
        if (!subRows[0]) return null;
        const submission = rowToDate<Submission>(subRows[0] as any, SUB_DATES);
        const inv = await this.findById(submission.invitationId);
        if (!inv) return null;
        const [fileRows] = await getPool().execute<RowDataPacket[]>("SELECT * FROM UploadedFile WHERE submissionId = ? ORDER BY uploadedAt ASC", [submission.id]);
        return { ...inv, submission: { ...submission, files: (fileRows as any[]).map((f) => rowToDate<UploadedFile>(f, FILE_DATES)) } };
      },

      async deleteById(id: string): Promise<void> {
        await ready();
        const conn = await getPool().getConnection();
        try {
          await conn.beginTransaction();
          const [subs] = await conn.execute<RowDataPacket[]>("SELECT id FROM Submission WHERE invitationId = ?", [id]);
          for (const s of subs as any[]) {
            await conn.execute("DELETE FROM UploadedFile WHERE submissionId = ?", [s.id]);
          }
          await conn.execute("DELETE FROM Submission WHERE invitationId = ?", [id]);
          await conn.execute("DELETE FROM Invitation WHERE id = ?", [id]);
          await conn.commit();
        } catch (e) {
          await conn.rollback();
          throw e;
        } finally {
          conn.release();
        }
      }
    },

    submission: {
      async createWithFilesAndUpdateInvitation(args: {
        id: string; invitationId: string; formData: string; signatureDataUrl: string;
        signedIp: string; signedAt: Date; signedHash: string; userAgent: string | null;
        agreementPdfPath: string; welcomeLetterPdfPath: string; termsPdfPath: string;
        declarationPdfPath: string;
        files: Array<{ category: string; originalName: string; storedPath: string; mimeType: string; size: number }>;
      }): Promise<void> {
        await ready();
        const conn = await getPool().getConnection();
        try {
          await conn.beginTransaction();
          await conn.execute(
            `INSERT INTO Submission (id, invitationId, formData, signatureDataUrl, signedIp, signedAt, signedHash, userAgent,
               agreementPdfPath, welcomeLetterPdfPath, termsPdfPath, declarationPdfPath)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [args.id, args.invitationId, args.formData, args.signatureDataUrl,
             args.signedIp, args.signedAt, args.signedHash, args.userAgent,
             args.agreementPdfPath, args.welcomeLetterPdfPath, args.termsPdfPath, args.declarationPdfPath]
          );
          for (const f of args.files) {
            await conn.execute(
              `INSERT INTO UploadedFile (id, submissionId, category, originalName, storedPath, mimeType, size) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [newId(), args.id, f.category, f.originalName, f.storedPath, f.mimeType, f.size]
            );
          }
          await conn.execute("UPDATE Invitation SET status = 'submitted', submittedAt = ? WHERE id = ?", [args.signedAt, args.invitationId]);
          await conn.commit();
        } catch (e) {
          await conn.rollback(); throw e;
        } finally {
          conn.release();
        }
      }
    },

    files: {
      async existsByStoredPath(storedPath: string): Promise<boolean> {
        await ready();
        const [r1] = await getPool().execute<RowDataPacket[]>("SELECT 1 FROM UploadedFile WHERE storedPath = ? LIMIT 1", [storedPath]);
        if ((r1 as any[])[0]) return true;
        const [r2] = await getPool().execute<RowDataPacket[]>(
          `SELECT 1 FROM Submission WHERE agreementPdfPath = ? OR welcomeLetterPdfPath = ? OR termsPdfPath = ? OR declarationPdfPath = ? LIMIT 1`,
          [storedPath, storedPath, storedPath, storedPath]
        );
        return Boolean((r2 as any[])[0]);
      },
      async findById(id: string): Promise<UploadedFile | null> {
        await ready();
        const [rows] = await getPool().execute<RowDataPacket[]>("SELECT * FROM UploadedFile WHERE id = ? LIMIT 1", [id]);
        const r = (rows as any[])[0];
        if (!r) return null;
        return {
          ...rowToDate<UploadedFile>(r, FILE_DATES),
          reviewStatus: r.reviewStatus || "pending",
          rejectionReason: r.rejectionReason ?? null,
          reviewedAt: r.reviewedAt ? new Date(r.reviewedAt) : null
        };
      },
      async review(id: string, status: "approved" | "rejected", reason?: string | null): Promise<void> {
        await ready();
        await getPool().execute(
          "UPDATE UploadedFile SET reviewStatus = ?, rejectionReason = ?, reviewedAt = ? WHERE id = ?",
          [status, status === "rejected" ? (reason || null) : null, new Date(), id]
        );
      },
      async replace(id: string, data: { originalName: string; storedPath: string; mimeType: string; size: number }): Promise<void> {
        await ready();
        await getPool().execute(
          `UPDATE UploadedFile SET originalName = ?, storedPath = ?, mimeType = ?, size = ?,
           reviewStatus = 'pending', rejectionReason = NULL, reviewedAt = NULL, uploadedAt = ? WHERE id = ?`,
          [data.originalName, data.storedPath, data.mimeType, data.size, new Date(), id]
        );
      }
    },

    submissionReview: {
      async setKyc(submissionId: string, kycStatus: string, notes?: string | null): Promise<void> {
        await ready();
        await getPool().execute(
          "UPDATE Submission SET kycStatus = ?, kycNotes = ?, kycReviewedAt = ? WHERE id = ?",
          [kycStatus, notes ?? null, new Date(), submissionId]
        );
      },
      async setRisk(submissionId: string, rating: string, rationale: string): Promise<void> {
        await ready();
        await getPool().execute(
          "UPDATE Submission SET riskRating = ?, riskRationale = ? WHERE id = ?",
          [rating, rationale, submissionId]
        );
      },
      async setScreening(submissionId: string, json: string): Promise<void> {
        await ready();
        await getPool().execute("UPDATE Submission SET screeningResult = ? WHERE id = ?", [json, submissionId]);
      }
    }
  };
}

/* ─────── Export unified db object ─────── */

export const db = USE_SQLITE ? makeSqliteDb() : makeMysqlDb();
export { newId };
