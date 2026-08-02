"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  databases,
  DB_ID,
  COL_OFFICES,
  COL_USERS,
  COL_ATTENDANCE,
  ID,
  Query,
  Office,
  AppUser,
  AttendanceRecord,
  getMyJwt,
} from "@/lib/appwrite";
import { useSession } from "@/lib/useSession";
import { getBrowserLocation } from "@/lib/geo";
import Topbar from "@/components/Topbar";

type Tab = "offices" | "employees" | "edit-attendance";

export default function AdminPage() {
  const { loading, authUser, profile, logout } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("offices");

  useEffect(() => {
    if (!loading && !authUser) router.replace("/login");
    if (!loading && profile && profile.role !== "superadmin") router.replace("/");
  }, [loading, authUser, profile, router]);

  if (loading || !profile) {
    return (
      <main className="min-h-screen flex items-center justify-center text-ink/50 text-sm">
        جاري التحميل…
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <Topbar profile={profile} onLogout={logout} />

      <div className="max-w-5xl mx-auto px-5 py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold">لوحة السوبر أدمن</h1>
          <p className="text-ink/50 text-sm mt-1">إدارة المكاتب، الموظفين، وتعديل سجلات الحضور</p>
        </div>

        <div className="flex gap-2 border-b border-line">
          {[
            { id: "offices", label: "المكاتب" },
            { id: "employees", label: "الموظفون" },
            { id: "edit-attendance", label: "تعديل سجل حضور" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as Tab)}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition ${
                tab === t.id ? "border-brand-500 text-brand-600" : "border-transparent text-ink/50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "offices" && <OfficesTab />}
        {tab === "employees" && <EmployeesTab />}
        {tab === "edit-attendance" && <EditAttendanceTab />}
      </div>
    </main>
  );
}

// ============================================================
// تبويب المكاتب
// ============================================================
function OfficesTab() {
  const [offices, setOffices] = useState<Office[]>([]);
  const [form, setForm] = useState({
    name: "",
    latitude: "",
    longitude: "",
    radiusMeters: "150",
    wifiSsid: "",
    wifiPublicIp: "",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await databases.listDocuments(DB_ID, COL_OFFICES, [Query.limit(100)]);
    setOffices(res.documents as unknown as Office[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function useCurrentLocation() {
    try {
      const pos = await getBrowserLocation();
      setForm((f) => ({
        ...f,
        latitude: String(pos.coords.latitude),
        longitude: String(pos.coords.longitude),
      }));
    } catch {
      setMsg("تعذر الحصول على الموقع الحالي، تأكد من إذن الموقع في المتصفح");
    }
  }

  async function addOffice(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await databases.createDocument(DB_ID, COL_OFFICES, ID.unique(), {
        name: form.name,
        latitude: parseFloat(form.latitude),
        longitude: parseFloat(form.longitude),
        radiusMeters: parseInt(form.radiusMeters, 10),
        wifiSsid: form.wifiSsid,
        wifiPublicIp: form.wifiPublicIp,
      });
      setForm({ name: "", latitude: "", longitude: "", radiusMeters: "150", wifiSsid: "", wifiPublicIp: "" });
      setMsg("تمت إضافة المكتب بنجاح");
      await load();
    } catch (err: any) {
      setMsg(err?.message || "حدث خطأ أثناء الإضافة");
    } finally {
      setBusy(false);
    }
  }

  async function deleteOffice(id: string) {
    if (!confirm("هل تريد حذف هذا المكتب؟")) return;
    await databases.deleteDocument(DB_ID, COL_OFFICES, id);
    await load();
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card p-5">
        <h2 className="font-semibold text-sm mb-4">إضافة مكتب جديد</h2>
        <form onSubmit={addOffice} className="space-y-3">
          <div>
            <label className="label">اسم المكتب</label>
            <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">خط العرض (Latitude)</label>
              <input required className="input" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
            </div>
            <div>
              <label className="label">خط الطول (Longitude)</label>
              <input required className="input" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
            </div>
          </div>
          <button type="button" onClick={useCurrentLocation} className="btn-ghost text-xs w-full">
            استخدام موقعي الحالي (إذا كنت واقفًا في المكتب الآن)
          </button>
          <div>
            <label className="label">نطاق السماح بالمتر</label>
            <input required type="number" className="input" value={form.radiusMeters} onChange={(e) => setForm({ ...form, radiusMeters: e.target.value })} />
          </div>
          <div>
            <label className="label">اسم شبكة الواي فاي (توثيقي فقط)</label>
            <input required className="input" value={form.wifiSsid} onChange={(e) => setForm({ ...form, wifiSsid: e.target.value })} />
          </div>
          <div>
            <label className="label">الـ IP العام لإنترنت المكتب</label>
            <input required className="input" placeholder="مثال: 41.65.12.9" value={form.wifiPublicIp} onChange={(e) => setForm({ ...form, wifiPublicIp: e.target.value })} />
            <p className="text-[11px] text-ink/40 mt-1">
              يمكنك معرفته بفتح موقع مثل whatismyipaddress.com من داخل شبكة المكتب
            </p>
          </div>

          {msg && <p className="text-xs text-brand-600">{msg}</p>}

          <button disabled={busy} className="btn-primary w-full">
            {busy ? "جاري الإضافة…" : "إضافة المكتب"}
          </button>
        </form>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-sm mb-4">المكاتب الحالية ({offices.length})</h2>
        <div className="space-y-3">
          {offices.map((o) => (
            <div key={o.$id} className="border border-line rounded-xl p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{o.name}</span>
                <button onClick={() => deleteOffice(o.$id)} className="text-danger text-xs hover:underline">
                  حذف
                </button>
              </div>
              <div className="text-xs text-ink/50 mt-1 space-y-0.5">
                <div>الإحداثيات: {o.latitude}, {o.longitude}</div>
                <div>النطاق المسموح: {o.radiusMeters} متر</div>
                <div>Wi-Fi: {o.wifiSsid}</div>
                <div>IP: {o.wifiPublicIp}</div>
              </div>
            </div>
          ))}
          {offices.length === 0 && <p className="text-sm text-ink/40">لا توجد مكاتب بعد</p>}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// تبويب الموظفين
// ============================================================
function EmployeesTab() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "employee",
    officeId: "",
    monthlySalary: "",
  });

  const load = useCallback(async () => {
    const [u, o] = await Promise.all([
      databases.listDocuments(DB_ID, COL_USERS, [Query.limit(500)]),
      databases.listDocuments(DB_ID, COL_OFFICES, [Query.limit(100)]),
    ]);
    setUsers(u.documents as unknown as AppUser[]);
    setOffices(o.documents as unknown as Office[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateUser(id: string, patch: Partial<AppUser>) {
    setBusy(true);
    await databases.updateDocument(DB_ID, COL_USERS, id, patch as any);
    await load();
    setBusy(false);
  }

  async function addEmployee(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const jwt = await getMyJwt();
      const res = await fetch("/api/admin/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jwt,
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          role: form.role,
          officeId: form.officeId,
          monthlySalary: form.monthlySalary ? parseFloat(form.monthlySalary) : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل إنشاء الموظف");

      setMsg(`تم إنشاء الحساب بنجاح: ${form.email}`);
      setForm({ fullName: "", email: "", password: "", role: "employee", officeId: "", monthlySalary: "" });
      setShowAddForm(false);
      await load();
    } catch (err: any) {
      setMsg(err.message || "حدث خطأ أثناء الإضافة");
    } finally {
      setBusy(false);
    }
  }

  async function deleteEmployee(u: AppUser) {
    if (!confirm(`متأكد إنك عايز تحذف "${u.fullName}"؟ هيتحذف حسابه وكل بياناته نهائيًا.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const jwt = await getMyJwt();
      const res = await fetch("/api/admin/employees", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jwt, authUserId: u.authUserId, profileDocId: u.$id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل الحذف");
      setMsg(`تم حذف "${u.fullName}"`);
      await load();
    } catch (err: any) {
      setMsg(err.message || "حدث خطأ أثناء الحذف");
    } finally {
      setBusy(false);
    }
  }

  const [editingUser, setEditingUser] = useState<AppUser | null>(null);

  async function saveEditedEmployee(patch: {
    fullName: string;
    email: string;
    password: string;
    role: string;
    officeId: string;
    monthlySalary: string;
  }) {
    if (!editingUser) return;
    setBusy(true);
    setMsg(null);
    try {
      const jwt = await getMyJwt();
      const res = await fetch("/api/admin/employees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jwt,
          authUserId: editingUser.authUserId,
          profileDocId: editingUser.$id,
          fullName: patch.fullName,
          email: patch.email,
          password: patch.password || undefined,
          role: patch.role,
          officeId: patch.officeId,
          monthlySalary: patch.monthlySalary ? parseFloat(patch.monthlySalary) : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل التعديل");
      setMsg(`تم تحديث بيانات "${patch.fullName}" بنجاح`);
      setEditingUser(null);
      await load();
    } catch (err: any) {
      setMsg(err.message || "حدث خطأ أثناء التعديل");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="card p-5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-sm">الموظفون ({users.length})</h2>
          <button onClick={() => setShowAddForm((v) => !v)} className="btn-primary !py-2 !px-4 text-xs">
            {showAddForm ? "إلغاء" : "+ إضافة موظف جديد"}
          </button>
        </div>

        {showAddForm && (
          <form onSubmit={addEmployee} className="border border-line rounded-xl p-4 mt-3 space-y-3 max-w-lg">
            <div>
              <label className="label">الاسم الكامل</label>
              <input required className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div>
              <label className="label">البريد الإلكتروني</label>
              <input required type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="label">كلمة السر (8 خانات على الأقل)</label>
              <input required type="text" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">الدور</label>
                <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="employee">موظف</option>
                  <option value="hr">HR</option>
                  <option value="superadmin">سوبر أدمن</option>
                </select>
              </div>
              <div>
                <label className="label">المكتب</label>
                <select className="input" value={form.officeId} onChange={(e) => setForm({ ...form, officeId: e.target.value })}>
                  <option value="">— بدون —</option>
                  {offices.map((o) => (
                    <option key={o.$id} value={o.$id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label">الراتب الشهري (جنيه)</label>
              <input type="number" step="0.01" className="input" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} placeholder="مثال: 10000" />
            </div>

            <button disabled={busy} className="btn-ok w-full">
              {busy ? "جاري الإنشاء…" : "إنشاء الحساب"}
            </button>
          </form>
        )}

        {msg && <p className="text-xs text-brand-600 mt-3">{msg}</p>}
      </div>

      <div className="card p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead>
              <tr className="text-ink/50 border-b border-line">
                <th className="py-2 font-medium">الاسم</th>
                <th className="py-2 font-medium">البريد</th>
                <th className="py-2 font-medium">الدور</th>
                <th className="py-2 font-medium">المكتب</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.$id} className="border-b border-line last:border-0">
                  <td className="py-2.5">
                    <div className="flex items-center gap-2">
                      <span>{u.fullName}</span>
                      {u.role === "employee" && !u.monthlySalary && (
                        <span className="badge bg-warn/10 text-warn !py-0.5 !px-2">بدون راتب</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 text-ink/60">{u.email}</td>
                  <td className="py-2.5">
                    <select
                      disabled={busy}
                      value={u.role}
                      onChange={(e) => updateUser(u.$id, { role: e.target.value as any })}
                      className="input !py-1.5 !w-auto"
                    >
                      <option value="employee">موظف</option>
                      <option value="hr">HR</option>
                      <option value="superadmin">سوبر أدمن</option>
                    </select>
                  </td>
                  <td className="py-2.5">
                    <select
                      disabled={busy}
                      value={u.officeId || ""}
                      onChange={(e) => updateUser(u.$id, { officeId: e.target.value })}
                      className="input !py-1.5 !w-auto"
                    >
                      <option value="">— بدون —</option>
                      {offices.map((o) => (
                        <option key={o.$id} value={o.$id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 flex gap-3">
                    <button onClick={() => setEditingUser(u)} disabled={busy} className="text-brand-600 text-xs hover:underline">
                      تعديل
                    </button>
                    <button onClick={() => deleteEmployee(u)} disabled={busy} className="text-danger text-xs hover:underline">
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-ink/40">
                    لا يوجد موظفون بعد
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingUser && (
        <EditEmployeeModal
          user={editingUser}
          offices={offices}
          busy={busy}
          onClose={() => setEditingUser(null)}
          onSave={saveEditedEmployee}
        />
      )}
    </div>
  );
}

// ============================================================
// نافذة تعديل بيانات موظف (اسم، إيميل، باسورد، دور، مكتب، راتب)
// ============================================================
function EditEmployeeModal({
  user,
  offices,
  busy,
  onClose,
  onSave,
}: {
  user: AppUser;
  offices: Office[];
  busy: boolean;
  onClose: () => void;
  onSave: (patch: {
    fullName: string;
    email: string;
    password: string;
    role: string;
    officeId: string;
    monthlySalary: string;
  }) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>(user.role);
  const [officeId, setOfficeId] = useState(user.officeId || "");
  const [monthlySalary, setMonthlySalary] = useState(String(user.monthlySalary ?? 0));

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="card p-6 w-full max-w-md">
        <h3 className="font-semibold text-sm mb-4">تعديل بيانات: {user.fullName}</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ fullName, email, password, role, officeId, monthlySalary });
          }}
          className="space-y-3"
        >
          <div>
            <label className="label">الاسم الكامل</label>
            <input required className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label className="label">البريد الإلكتروني</label>
            <input required type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label">كلمة سر جديدة (اتركها فاضية لو مش عايز تغيّرها)</label>
            <input type="text" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 خانات على الأقل" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">الدور</label>
              <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="employee">موظف</option>
                <option value="hr">HR</option>
                <option value="superadmin">سوبر أدمن</option>
              </select>
            </div>
            <div>
              <label className="label">المكتب</label>
              <select className="input" value={officeId} onChange={(e) => setOfficeId(e.target.value)}>
                <option value="">— بدون —</option>
                {offices.map((o) => (
                  <option key={o.$id} value={o.$id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">الراتب الشهري (جنيه)</label>
            <input type="number" step="0.01" className="input" value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">
              إلغاء
            </button>
            <button disabled={busy} className="btn-primary flex-1">
              {busy ? "جاري الحفظ…" : "حفظ التعديلات"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// تبويب تعديل سجل حضور موظف
// ============================================================
function EditAttendanceTab() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [userId, setUserId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    databases.listDocuments(DB_ID, COL_USERS, [Query.equal("role", "employee"), Query.limit(500)]).then((res) =>
      setUsers(res.documents as unknown as AppUser[])
    );
  }, []);

  const load = useCallback(async () => {
    if (!userId) return;
    const res = await databases.listDocuments(DB_ID, COL_ATTENDANCE, [
      Query.equal("userId", userId),
      Query.equal("date", date),
      Query.limit(1),
    ]);
    const rec = (res.documents[0] as unknown as AttendanceRecord) || null;
    setRecord(rec);
    setCheckIn(rec?.checkIn ? rec.checkIn.slice(11, 16) : "");
    setCheckOut(rec?.checkOut ? rec.checkOut.slice(11, 16) : "");
  }, [userId, date]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!userId) return;
    setBusy(true);
    setMsg(null);
    try {
      const user = users.find((u) => u.$id === userId)!;
      const checkInIso = checkIn ? `${date}T${checkIn}:00.000Z` : null;
      const checkOutIso = checkOut ? `${date}T${checkOut}:00.000Z` : null;
      let workedMinutes: number | null = null;
      let status: AttendanceRecord["status"] = "absent";
      if (checkInIso && checkOutIso) {
        workedMinutes = Math.max(
          0,
          Math.round((new Date(checkOutIso).getTime() - new Date(checkInIso).getTime()) / 60000)
        );
        status = "present";
      } else if (checkInIso) {
        status = "in_progress";
      }

      const payload = {
        userId,
        userName: user.fullName,
        officeId: user.officeId,
        date,
        checkIn: checkInIso,
        checkOut: checkOutIso,
        status,
        workedMinutes,
      };

      if (record) {
        await databases.updateDocument(DB_ID, COL_ATTENDANCE, record.$id, payload);
      } else {
        await databases.createDocument(DB_ID, COL_ATTENDANCE, ID.unique(), payload);
      }
      setMsg("تم حفظ التعديل بنجاح");
      await load();
    } catch (err: any) {
      setMsg(err?.message || "حدث خطأ أثناء الحفظ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5 max-w-lg">
      <h2 className="font-semibold text-sm mb-4">تعديل سجل حضور موظف (صلاحية كاملة)</h2>
      <div className="space-y-3">
        <div>
          <label className="label">الموظف</label>
          <select className="input" value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">اختر موظفًا</option>
            {users.map((u) => (
              <option key={u.$id} value={u.$id}>
                {u.fullName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">التاريخ</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">وقت الحضور</label>
            <input type="time" className="input" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
          </div>
          <div>
            <label className="label">وقت الانصراف</label>
            <input type="time" className="input" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
          </div>
        </div>

        {msg && <p className="text-xs text-brand-600">{msg}</p>}

        <button disabled={!userId || busy} onClick={save} className="btn-primary w-full">
          {busy ? "جاري الحفظ…" : "حفظ التعديل"}
        </button>
      </div>
    </div>
  );
}
