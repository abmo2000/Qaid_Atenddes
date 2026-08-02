/**
 * سكربت إعداد Appwrite تلقائيًا:
 * - ينشئ قاعدة البيانات والكوليكشنز والحقول والفهارس والصلاحيات
 * - ينشئ حساب Auth للسوبر أدمن + بروفايله في users collection
 *
 * الاستخدام:
 *   1) عبّي القيم في .env.local (خصوصًا APPWRITE_API_KEY الذي يجب أن يملك صلاحيات
 *      databases.write, users.write من Appwrite Console > API Keys)
 *   2) شغّل: npm run seed
 */
import { Client, Databases, Users, Permission, Role, ID } from "node-appwrite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// تحميل .env.local يدويًا (بدون مكتبات إضافية)
function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(envPath)) {
    console.error("❌ ملف .env.local غير موجود. انسخ .env.local.example وعدّله أولاً.");
    process.exit(1);
  }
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

const ENDPOINT = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const API_KEY = process.env.APPWRITE_API_KEY;
const DB_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "attendance_db";
const COL_USERS = process.env.NEXT_PUBLIC_APPWRITE_USERS_COLLECTION_ID || "users";
const COL_OFFICES = process.env.NEXT_PUBLIC_APPWRITE_OFFICES_COLLECTION_ID || "offices";
const COL_ATTENDANCE = process.env.NEXT_PUBLIC_APPWRITE_ATTENDANCE_COLLECTION_ID || "attendance";

const SUPERADMIN_EMAIL = process.env.SEED_SUPERADMIN_EMAIL || "admin@company.com";
const SUPERADMIN_PASSWORD = process.env.SEED_SUPERADMIN_PASSWORD || "ChangeMe123!";
const SUPERADMIN_NAME = process.env.SEED_SUPERADMIN_NAME || "مدير النظام";

if (!ENDPOINT || !PROJECT_ID || !API_KEY) {
  console.error("❌ تأكد من تعبئة NEXT_PUBLIC_APPWRITE_ENDPOINT, NEXT_PUBLIC_APPWRITE_PROJECT_ID, APPWRITE_API_KEY في .env.local");
  process.exit(1);
}

const client = new Client().setEndpoint(ENDPOINT).setProject(PROJECT_ID).setKey(API_KEY);
const databases = new Databases(client);
const users = new Users(client);

async function ensureDatabase() {
  try {
    await databases.get(DB_ID);
    console.log("✔ قاعدة البيانات موجودة بالفعل");
  } catch {
    await databases.create(DB_ID, "Attendance DB");
    console.log("✔ تم إنشاء قاعدة البيانات");
  }
}

async function ensureCollection(id, name, perms) {
  try {
    await databases.getCollection(DB_ID, id);
    console.log(`✔ الكوليكشن "${name}" موجود بالفعل`);
  } catch {
    await databases.createCollection(DB_ID, id, name, perms, false, true);
    console.log(`✔ تم إنشاء الكوليكشن "${name}"`);
  }
}

async function ensureAttr(fn, ...args) {
  try {
    await fn(...args);
  } catch (e) {
    if (!String(e.message).includes("already exists")) {
      console.warn(`  ⚠ ${args[1]}: ${e.message}`);
    }
  }
}

async function main() {
  console.log("🚀 بدء إعداد Appwrite...\n");

  await ensureDatabase();

  // ملاحظة أمنية: للتبسيط في البداية، الصلاحيات هنا مفتوحة لأي مستخدم مسجّل دخول
  // (Role.users()) والتحكم الفعلي في من يقدر يعمل ايه يتم من داخل واجهة التطبيق
  // حسب الدور (role) المخزّن في بروفايل المستخدم. لتشديد الحماية فعليًا على
  // مستوى قاعدة البيانات، أنشئ Team باسم "superadmins" من Appwrite Console
  // وقيّد صلاحيات الكتابة عليه بدلاً من Role.users(). راجع README.md.

  // ============ Collection: users (بروفايلات المستخدمين + الأدوار) ============
  await ensureCollection(COL_USERS, "Users", [
    Permission.read(Role.users()),
    Permission.create(Role.users()),
    Permission.update(Role.users()),
    Permission.delete(Role.users()),
  ]);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_USERS, "authUserId", 64, true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_USERS, "fullName", 128, true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_USERS, "email", 128, true);
  await ensureAttr(databases.createEnumAttribute.bind(databases), DB_ID, COL_USERS, "role", ["employee", "hr", "superadmin"], true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_USERS, "officeId", 64, false);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_USERS, "monthlySalary", false, undefined, undefined, 0);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_USERS, "standardDailyHours", false, undefined, undefined, 9);
  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_USERS, "idx_authUserId", "key", ["authUserId"]);

  // ============ Collection: offices (بيانات المكاتب) ============
  await ensureCollection(COL_OFFICES, "Offices", [
    Permission.read(Role.users()),
    Permission.create(Role.users()),
    Permission.update(Role.users()),
    Permission.delete(Role.users()),
  ]);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_OFFICES, "name", 128, true);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_OFFICES, "latitude", true);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_OFFICES, "longitude", true);
  await ensureAttr(databases.createIntegerAttribute.bind(databases), DB_ID, COL_OFFICES, "radiusMeters", true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_OFFICES, "wifiSsid", 128, true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_OFFICES, "wifiPublicIp", 64, true);

  // ============ Collection: attendance (سجلات الحضور والانصراف) ============
  await ensureCollection(COL_ATTENDANCE, "Attendance", [
    Permission.read(Role.users()),
    Permission.create(Role.users()),
    Permission.update(Role.users()),
    Permission.delete(Role.users()),
  ]);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "userId", 64, true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "userName", 128, true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "officeId", 64, true);
  await ensureAttr(databases.createStringAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "date", 10, true);
  await ensureAttr(databases.createDatetimeAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "checkIn", false);
  await ensureAttr(databases.createDatetimeAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "checkOut", false);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "checkInLat", false);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "checkInLng", false);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "checkOutLat", false);
  await ensureAttr(databases.createFloatAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "checkOutLng", false);
  await ensureAttr(databases.createEnumAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "status", ["present", "absent", "in_progress"], true);
  await ensureAttr(databases.createIntegerAttribute.bind(databases), DB_ID, COL_ATTENDANCE, "workedMinutes", false);

  console.log("\n⏳ الانتظار 5 ثوانٍ ريثما تكتمل الحقول قبل إنشاء الفهارس...");
  await new Promise((r) => setTimeout(r, 5000));

  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_ATTENDANCE, "idx_userId", "key", ["userId"]);
  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_ATTENDANCE, "idx_date", "key", ["date"]);
  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_ATTENDANCE, "idx_user_date", "key", ["userId", "date"]);

  // ============ إنشاء حساب السوبر أدمن ============
  console.log("\n👤 إنشاء حساب السوبر أدمن...");
  let authUser;
  try {
    authUser = await users.create(ID.unique(), SUPERADMIN_EMAIL, undefined, SUPERADMIN_PASSWORD, SUPERADMIN_NAME);
    console.log(`✔ تم إنشاء حساب Auth: ${SUPERADMIN_EMAIL}`);
  } catch (e) {
    if (String(e.message).includes("already exists")) {
      const list = await users.list();
      authUser = list.users.find((u) => u.email === SUPERADMIN_EMAIL);
      console.log("✔ حساب السوبر أدمن موجود بالفعل، سيتم إعادة استخدامه");
    } else {
      throw e;
    }
  }

  try {
    await databases.createDocument(DB_ID, COL_USERS, ID.unique(), {
      authUserId: authUser.$id,
      fullName: SUPERADMIN_NAME,
      email: SUPERADMIN_EMAIL,
      role: "superadmin",
      officeId: "",
    });
    console.log("✔ تم إنشاء بروفايل السوبر أدمن في قاعدة البيانات");
  } catch (e) {
    console.log("ℹ بروفايل السوبر أدمن موجود بالفعل أو حدث خطأ:", e.message);
  }

  console.log("\n✅ تم الإعداد بنجاح!");
  console.log(`   سجل الدخول بـ: ${SUPERADMIN_EMAIL} / ${SUPERADMIN_PASSWORD}`);
  console.log("   ⚠ غيّر كلمة المرور فورًا بعد أول دخول.");
}

main().catch((e) => {
  console.error("\n❌ حدث خطأ:", e);
  process.exit(1);
});
