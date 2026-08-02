import { NextRequest, NextResponse } from "next/server";
import { ID } from "node-appwrite";
import { getServerDatabases, getServerUsers, requireSuperAdmin } from "@/lib/appwrite-server";

const DB_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID!;
const COL_USERS = process.env.NEXT_PUBLIC_APPWRITE_USERS_COLLECTION_ID!;

// ============================================================
// POST: إنشاء موظف جديد (حساب Auth + بروفايل)
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { jwt, fullName, email, password, role, officeId, monthlySalary, standardDailyHours } = body;

    if (!jwt) return NextResponse.json({ error: "مفقود: جلسة الدخول" }, { status: 401 });
    await requireSuperAdmin(jwt);

    if (!fullName || !email || !password) {
      return NextResponse.json({ error: "الاسم والإيميل وكلمة السر مطلوبين" }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "كلمة السر لازم تكون 8 خانات على الأقل" }, { status: 400 });
    }

    const users = getServerUsers();
    const databases = getServerDatabases();

    const authUser = await users.create(ID.unique(), email, undefined, password, fullName);

    const profile = await databases.createDocument(DB_ID, COL_USERS, ID.unique(), {
      authUserId: authUser.$id,
      fullName,
      email,
      role: role || "employee",
      officeId: officeId || "",
      monthlySalary: monthlySalary ?? 0,
      standardDailyHours: standardDailyHours ?? 9,
    });

    return NextResponse.json({ ok: true, profile });
  } catch (err: any) {
    const message = err?.response?.message || err?.message || "حدث خطأ غير متوقع";
    const status = message.includes("غير مصرح") ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

// ============================================================
// PATCH: تعديل بيانات موظف موجود (الاسم/الإيميل/الباسورد/الدور/المكتب/الراتب)
// ============================================================
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      jwt,
      authUserId,
      profileDocId,
      fullName,
      email,
      password,
      role,
      officeId,
      monthlySalary,
      standardDailyHours,
    } = body;

    if (!jwt) return NextResponse.json({ error: "مفقود: جلسة الدخول" }, { status: 401 });
    await requireSuperAdmin(jwt);

    if (!authUserId || !profileDocId) {
      return NextResponse.json({ error: "بيانات ناقصة للتعديل" }, { status: 400 });
    }

    const users = getServerUsers();
    const databases = getServerDatabases();

    // تحديث حساب الـ Auth (الاسم / الإيميل / الباسورد لو اتبعتوا)
    if (fullName) {
      await users.updateName(authUserId, fullName);
    }
    if (email) {
      await users.updateEmail(authUserId, email);
    }
    if (password) {
      if (password.length < 8) {
        return NextResponse.json({ error: "كلمة السر لازم تكون 8 خانات على الأقل" }, { status: 400 });
      }
      await users.updatePassword(authUserId, password);
    }

    // تحديث بروفايل قاعدة البيانات
    const profilePatch: Record<string, any> = {};
    if (fullName) profilePatch.fullName = fullName;
    if (email) profilePatch.email = email;
    if (role) profilePatch.role = role;
    if (officeId !== undefined) profilePatch.officeId = officeId;
    if (monthlySalary !== undefined) profilePatch.monthlySalary = monthlySalary;
    if (standardDailyHours !== undefined) profilePatch.standardDailyHours = standardDailyHours;

    const updated = await databases.updateDocument(DB_ID, COL_USERS, profileDocId, profilePatch);

    return NextResponse.json({ ok: true, profile: updated });
  } catch (err: any) {
    const message = err?.response?.message || err?.message || "حدث خطأ غير متوقع";
    const status = message.includes("غير مصرح") ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

// ============================================================
// DELETE: حذف موظف (حساب Auth + بروفايله + سجلات حضوره)
// ============================================================
export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    const { jwt, authUserId, profileDocId } = body;

    if (!jwt) return NextResponse.json({ error: "مفقود: جلسة الدخول" }, { status: 401 });
    await requireSuperAdmin(jwt);

    if (!authUserId || !profileDocId) {
      return NextResponse.json({ error: "بيانات ناقصة للحذف" }, { status: 400 });
    }

    const users = getServerUsers();
    const databases = getServerDatabases();

    try {
      await databases.deleteDocument(DB_ID, COL_USERS, profileDocId);
    } catch {
      /* البروفايل ممكن يكون اتمسح قبل كده، نكمل عادي */
    }

    try {
      await users.delete(authUserId);
    } catch {
      /* حساب الـ Auth ممكن يكون اتمسح قبل كده، نكمل عادي */
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    const message = err?.response?.message || err?.message || "حدث خطأ غير متوقع";
    const status = message.includes("غير مصرح") ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
