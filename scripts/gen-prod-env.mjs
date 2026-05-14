import bcrypt from "bcryptjs";
import crypto from "crypto";
import fs from "fs";

const password = process.argv[2] || "admin123";
const hash = bcrypt.hashSync(password, 10);
const escaped = hash.replace(/\$/g, "\\$");
const ss = crypto.randomBytes(32).toString("hex");
const ek = crypto.randomBytes(32).toString("hex");

const env = `DATABASE_URL="mysql://onboardi_kdn:KuWTIY81cSdoH4tLis562x@localhost:3306/onboardi_kdn"
APP_URL="https://onboarding-kclc.com"
APP_NAME="Kadernani & Company Legal Consultants Ltd"
ADMIN_PASSWORD_HASH="${escaped}"
SESSION_SECRET="${ss}"
ENCRYPTION_KEY="${ek}"
SMTP_HOST="localhost"
SMTP_PORT="25"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM="onboarding@onboarding-kclc.com"
ADMIN_EMAIL="alksibati@gmail.com"
STORAGE_DIR="/home/onboardi/kdn-app/storage"
FIRM_NAME="Kadernani & Company Legal Consultants Ltd"
FIRM_ADDRESS="Dubai, United Arab Emirates"
FIRM_EMAIL="info@kadernani.com"
FIRM_PHONE=""
FIRM_SIGNATURE_PATH="./templates/firm-signature.png"
PORT="3000"
NODE_ENV="production"
`;

fs.writeFileSync("C:/temp/kdn-prod.env", env);
console.log(`OK ${env.length} bytes. Password: ${password}`);
console.log(`Hash escaped: ${escaped}`);
