import { Client, Databases, Users, Account, Query } from "node-appwrite";

// ============================================================
// هذا الملف يعمل على السيرفر فقط (API Routes) ولا يصل للمتصفح إطلاقًا.
// بيستخدم الـ API Key السري عشان يقدر ينشئ/يحذف حسابات مستخدمين،
// وده اللي مش ممكن نعمله من المتصفح مباشرة لأسباب أمنية.
// ============================================================

export function getServerClient() {
  return new Client()
    .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
    .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
    .setKey(process.env.APPWRITE_API_KEY!);
}

export function getServerDatabases() {
  return new Databases(getServerClient());
}

export function getServerUsers() {
  return new Users(getServerClient());
}

// يتحقق من الـ JWT اللي بعتهولنا المتصفح، ويرجّع الـ authUserId بتاعه
export async function verifyJwtAndGetAuthUserId(jwt: string): Promise<string> {
  const jwtClient = new Client()
    .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
    .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
    .setJWT(jwt);
  const account = new Account(jwtClient);
  const authUser = await account.get();
  return authUser.$id;
}

// يتأكد إن صاحب الـ JWT ده فعلاً "سوبر أدمن" قبل ما نسمحله يعمل أي عملية حساسة
export async function requireSuperAdmin(jwt: string) {
  const authUserId = await verifyJwtAndGetAuthUserId(jwt);
  const databases = getServerDatabases();

  const DB_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID!;
  const COL_USERS = process.env.NEXT_PUBLIC_APPWRITE_USERS_COLLECTION_ID!;

  const res = await databases.listDocuments(DB_ID, COL_USERS, [
    Query.equal("authUserId", authUserId),
    Query.limit(1),
  ]);

  const profile = (res.documents as any[])[0];
  if (!profile || profile.role !== "superadmin") {
    throw new Error("غير مصرح لك بهذه العملية — لازم تكون سوبر أدمن");
  }
  return { authUserId, profile };
}
