/**
 * Appwrite setup script:
 * - creates the database, collections, attributes, indexes, and permissions
 * - creates an Auth super admin user and its profile document in the users collection
 *
 * Usage:
 *   1) Fill in .env.local (especially APPWRITE_API_KEY with databases.write and users.write permissions)
 *   2) Run: npm run seed
 */
import { Client, Databases, Users, Permission, Role, ID } from "node-appwrite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env.local manually (no extra packages)
function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(envPath)) {
    console.error("❌ .env.local is missing. Copy .env.local.example and edit it first.");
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
    process.env[key] = value;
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
const SUPERADMIN_NAME = process.env.SEED_SUPERADMIN_NAME || "System Admin";

const HR_EMAIL = process.env.SEED_HR_EMAIL || "Hazem@qaideg.com";
const HR_PASSWORD = process.env.SEED_HR_PASSWORD || "Ha@0100!";
const HR_NAME = process.env.SEED_HR_NAME || "HR User";

const EMPLOYEES = [
  { fullName: "عبدالله محمد", email: "abdullah.mohamed@qaideg.com", password: "abdullah@0100" },
  { fullName: "محمد هاني", email: "mohamed.hany@qaideg.com", password: "mohamed@0100" },
  { fullName: "ادهم الحضري", email: "adham.elhadary@qaideg.com", password: "adham@0100" },
  { fullName: "محمود محمد", email: "mahmoud.mohamed@qaideg.com", password: "mahmoud@0100" },
  { fullName: "محمود محسن", email: "mahmoud.mohsen@qaideg.com", password: "mahmoud@0100" },
  { fullName: "هاني قايد", email: "hany.qaid@qaideg.com", password: "hany@0100" },
  { fullName: "الشيخ حازم", email: "sheikh.hazem@qaideg.com", password: "sheikh@0100" },
  { fullName: "احمد سندره", email: "ahmed.sandara@qaideg.com", password: "ahmed@0100" },
  { fullName: "كريم غريب", email: "kareem.ghareeb@qaideg.com", password: "kareem@0100" },
  { fullName: "زغلول", email: "zaghloul@qaideg.com", password: "zaghloul@0100" },
  { fullName: "يوسف علي", email: "yousef.ali@qaideg.com", password: "yousef@0100" },
];

if (!ENDPOINT || !PROJECT_ID || !API_KEY) {
  console.error("❌ Make sure NEXT_PUBLIC_APPWRITE_ENDPOINT, NEXT_PUBLIC_APPWRITE_PROJECT_ID, and APPWRITE_API_KEY are set in .env.local");
  process.exit(1);
}

const client = new Client().setEndpoint(ENDPOINT).setProject(PROJECT_ID).setKey(API_KEY);
const databases = new Databases(client);
const users = new Users(client);

async function ensureDatabase() {
  try {
    await databases.get(DB_ID);
    console.log("✔ Database already exists");
  } catch {
    await databases.create(DB_ID, "Attendance DB");
    console.log("✔ Created the database");
  }
}

async function ensureCollection(id, name, perms) {
  try {
    await databases.getCollection(DB_ID, id);
    console.log(`✔ Collection "${name}" already exists`);
  } catch {
    await databases.createCollection(DB_ID, id, name, perms, false, true);
    console.log(`✔ Created collection "${name}"`);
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

function validatePassword(password, email) {
  if (typeof password !== "string" || password.length < 8 || password.length > 256) {
    throw new Error(`Invalid password for ${email}: Appwrite requires 8-256 characters.`);
  }
}

async function createUserIfMissing(email, password, name) {
  if (!email || !password || !name) {
    throw new Error(`Missing user seed data for ${email || name}`);
  }

  validatePassword(password, email);

  console.log(`Creating auth user: ${email} (password length: ${password.length})`);
  try {
    return await users.create(ID.unique(), email, undefined, password, name);
  } catch (e) {
    const message = String(e.message || "");
    if (message.includes("already exists")) {
      const list = await users.list();
      const existing = list.users.find((u) => u.email === email);
      if (existing) {
        console.log(`✔ Account already exists, reusing: ${email}`);
        return existing;
      }
    }
    throw e;
  }
}

async function main() {
  console.log("🚀 Starting Appwrite setup...\n");

  await ensureDatabase();

  // Security note: this starter setup uses open permissions for logged-in users
  // (Role.users()). The real access control is enforced by the app based on the
  // role stored in the user's profile. To harden the database, create a
  // "superadmins" Team in Appwrite Console and restrict write access through it
  // instead of using Role.users(). See README.md.

  // ============ Collection: users (user profiles + roles) ============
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
  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_USERS, "idx_authUserId", "key", ["authUserId"]);

  // ============ Collection: offices (office data) ============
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

  // ============ Collection: attendance (check-in/check-out records) ============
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

  console.log("\n⏳ Waiting 5 seconds for attributes to be ready before creating indexes...");
  await new Promise((r) => setTimeout(r, 5000));

  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_ATTENDANCE, "idx_userId", "key", ["userId"]);
  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_ATTENDANCE, "idx_date", "key", ["date"]);
  await ensureAttr(databases.createIndex.bind(databases), DB_ID, COL_ATTENDANCE, "idx_user_date", "key", ["userId", "date"]);

  // ============ Creating Super Admin account ============
  console.log("\n👤 Creating Super Admin account...");
  const authUser = await createUserIfMissing(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD, SUPERADMIN_NAME);

  try {
    await databases.createDocument(DB_ID, COL_USERS, ID.unique(), {
      authUserId: authUser.$id,
      fullName: SUPERADMIN_NAME,
      email: SUPERADMIN_EMAIL,
      role: "superadmin",
      officeId: "",
    });
    console.log("✔ Created Super Admin profile in the database");
  } catch (e) {
    console.log("ℹ Super Admin profile already exists or an error occurred:", e.message);
  }

  console.log("\n👤 Creating HR account...");
  const hrAuthUser = await createUserIfMissing(HR_EMAIL, HR_PASSWORD, HR_NAME);

  try {
    await databases.createDocument(DB_ID, COL_USERS, ID.unique(), {
      authUserId: hrAuthUser.$id,
      fullName: HR_NAME,
      email: HR_EMAIL,
      role: "hr",
      officeId: "",
    });
    console.log("✔ Created HR profile in the database");
  } catch (e) {
    console.log("ℹ HR profile already exists or an error occurred:", e.message);
  }

  console.log("\n👤 Creating employee accounts...");
  for (const employee of EMPLOYEES) {
    const employeeAuthUser = await createUserIfMissing(employee.email, employee.password, employee.fullName);

    try {
      await databases.createDocument(DB_ID, COL_USERS, ID.unique(), {
        authUserId: employeeAuthUser.$id,
        fullName: employee.fullName,
        email: employee.email,
        role: "employee",
        officeId: "",
      });
      console.log(`✔ Created Employee profile: ${employee.email}`);
    } catch (e) {
      console.log(`ℹ Employee profile already exists or an error occurred for ${employee.email}:`, e.message);
    }
  }

  console.log("\n✅ Setup completed successfully!");
  console.log(`   Login with: ${SUPERADMIN_EMAIL} / ${SUPERADMIN_PASSWORD}`);
  console.log(`   HR login: ${HR_EMAIL} / ${HR_PASSWORD}`);
  console.log("   Employee logins: use individual employee emails with password name@0100");
  console.log("   ⚠ Change the passwords immediately after the first login.");
}

main().catch((e) => {
  console.error("\n❌ Error occurred:", e);
  process.exit(1);
});
