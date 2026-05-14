import bcrypt from "bcryptjs";
import crypto from "crypto";
import fs from "fs";

const password = process.argv[2] || "admin123";
const hash = bcrypt.hashSync(password, 10);
const escaped = hash.replace(/\$/g, "\\$");

const env = `DATABASE_URL="file:./dev.db"
APP_URL="http://localhost:3000"
APP_NAME="Kadernani & Company Legal Consultants Ltd"
ADMIN_PASSWORD_HASH="${escaped}"
SESSION_SECRET="${crypto.randomBytes(32).toString("hex")}"
SMTP_HOST="localhost"
SMTP_PORT="2525"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM="onboarding@kadernani.test"
ADMIN_EMAIL="admin@kadernani.test"
ENCRYPTION_KEY="${crypto.randomBytes(32).toString("hex")}"
STORAGE_DIR="./storage"
FIRM_NAME="Kadernani & Company Legal Consultants Ltd"
FIRM_ADDRESS="Dubai, United Arab Emirates"
FIRM_EMAIL="info@kadernani.test"
FIRM_PHONE=""
FIRM_SIGNATURE_PATH="./templates/firm-signature.png"
`;

fs.writeFileSync(".env", env);
console.log(`.env written. Admin password: ${password}`);
console.log(`Hash (escaped for .env): ${escaped}`);
console.log(`Original hash: ${hash}`);
