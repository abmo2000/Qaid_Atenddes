import { Client, Account, Databases, ID, Query } from "appwrite";

// ============================================================
// Appwrite Client SDK setup — يعمل داخل المتصفح (Client Component)
// ============================================================
export const APPWRITE_ENDPOINT = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!;
export const APPWRITE_PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!;

export const DB_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID!;
export const COL_USERS = process.env.NEXT_PUBLIC_APPWRITE_USERS_COLLECTION_ID!;
export const COL_OFFICES = process.env.NEXT_PUBLIC_APPWRITE_OFFICES_COLLECTION_ID!;
export const COL_ATTENDANCE = process.env.NEXT_PUBLIC_APPWRITE_ATTENDANCE_COLLECTION_ID!;

const client = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID);

export const account = new Account(client);
export const databases = new Databases(client);
export { ID, Query, client };

// ============================================================
// أنواع البيانات (Types)
// ============================================================
export type Role = "employee" | "hr" | "superadmin";

export interface AppUser {
  $id: string;
  authUserId: string;
  fullName: string;
  email: string;
  role: Role;
  officeId: string;
  monthlySalary?: number;
  standardDailyHours?: number;
}

export interface Office {
  $id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  wifiSsid: string;
  wifiPublicIp: string;
}

export interface AttendanceRecord {
  $id: string;
  userId: string;
  userName: string;
  officeId: string;
  date: string; // YYYY-MM-DD
  checkIn: string | null; // ISO datetime
  checkOut: string | null; // ISO datetime
  checkInLat?: number;
  checkInLng?: number;
  checkOutLat?: number;
  checkOutLng?: number;
  status: "present" | "absent" | "in_progress";
  workedMinutes: number | null;
}

// ============================================================
// دوال مساعدة عامة للتعامل مع بيانات المستخدم/الحضور
// ============================================================
export async function getMyProfile(authUserId: string): Promise<AppUser | null> {
  const res = await databases.listDocuments(DB_ID, COL_USERS, [
    Query.equal("authUserId", authUserId),
    Query.limit(1),
  ]);
  if (res.documents.length === 0) return null;
  return res.documents[0] as unknown as AppUser;
}

// بنستخدمها عشان نثبت هويتنا لـ API Routes السيرفر (زي إضافة/حذف موظف)
export async function getMyJwt(): Promise<string> {
  const res = await account.createJWT();
  return res.jwt;
}

export async function getOffice(officeId: string): Promise<Office | null> {
  try {
    const doc = await databases.getDocument(DB_ID, COL_OFFICES, officeId);
    return doc as unknown as Office;
  } catch {
    return null;
  }
}

export async function listOffices(): Promise<Office[]> {
  const res = await databases.listDocuments(DB_ID, COL_OFFICES, [Query.limit(100)]);
  return res.documents as unknown as Office[];
}
