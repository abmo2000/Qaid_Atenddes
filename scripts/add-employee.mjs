/**
 * سكربت سريع لإضافة موظف جديد: ينشئ حساب Auth + بروفايل في users collection.
 *
 * الاستخدام:
 *   node scripts/add-employee.mjs "اسم الموظف" "email@company.com" "password123" employee OFFICE_ID
 *
 * role يمكن أن تكون: employee | hr | superadmin
 * OFFICE_ID اختياري (اتركه فارغًا لو الموظف hr أو superadmin)
 */
import { Client, Databases, Users, ID } from "node-appwrite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env.local");
  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    process.env[key] = process.env[key] || value;
  }
}
loadEnv();

const [, , name, email, password, role = "employee", officeId = ""] = process.argv;

if (!name || !email || !password) {
  console.error('الاستخدام: node scripts/add-employee.mjs "الاسم" "email" "password" [employee|hr|superadmin] [officeId]');
  process.exit(1);
}

const client = new Client()
  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT)
  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);

const databases = new Databases(client);
const users = new Users(client);

const DB_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
const COL_USERS = process.env.NEXT_PUBLIC_APPWRITE_USERS_COLLECTION_ID;

async function main() {
  const authUser = await users.create(ID.unique(), email, undefined, password, name);
  await databases.createDocument(DB_ID, COL_USERS, ID.unique(), {
    authUserId: authUser.$id,
    fullName: name,
    email,
    role,
    officeId,
  });
  console.log(`✅ تم إنشاء الموظف: ${name} (${email}) بدور ${role}`);
}

main().catch((e) => {
  console.error("❌ خطأ:", e.message);
  process.exit(1);
});
