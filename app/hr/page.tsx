"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  databases,
  DB_ID,
  COL_ATTENDANCE,
  COL_USERS,
  Query,
  AttendanceRecord,
  AppUser,
} from "@/lib/appwrite";
import { useSession } from "@/lib/useSession";
import Topbar from "@/components/Topbar";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDuration(minutes: number | null) {
  if (minutes === null) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}س ${m}د`;
}

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}

type Tab = "daily" | "payroll";

export default function HrPage() {
  const { loading, authUser, profile, logout } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("daily");

  useEffect(() => {
    if (!loading && !authUser) router.replace("/login");
    if (!loading && profile && !["hr", "superadmin"].includes(profile.role)) router.replace("/");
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

      <div className="max-w-6xl mx-auto px-5 py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold">لوحة الموارد البشرية</h1>
          <p className="text-ink/50 text-sm mt-1">متابعة الحضور اليومي وحساب رواتب الموظفين</p>
        </div>

        <div className="flex gap-2 border-b border-line">
          {[
            { id: "daily", label: "الحضور اليومي" },
            { id: "payroll", label: "الرواتب" },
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

        {tab === "daily" && <DailyAttendanceTab />}
        {tab === "payroll" && <PayrollTab />}
      </div>
    </main>
  );
}

// ============================================================
// تبويب الحضور اليومي (نفس الشاشة القديمة)
// ============================================================
function DailyAttendanceTab() {
  const [date, setDate] = useState(todayStr());
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [allEmployees, setAllEmployees] = useState<AppUser[]>([]);
  const [busy, setBusy] = useState(true);

  const loadData = useCallback(async () => {
    setBusy(true);
    const [attRes, usersRes] = await Promise.all([
      databases.listDocuments(DB_ID, COL_ATTENDANCE, [Query.equal("date", date), Query.limit(500)]),
      databases.listDocuments(DB_ID, COL_USERS, [Query.equal("role", "employee"), Query.limit(500)]),
    ]);
    setRecords(attRes.documents as unknown as AttendanceRecord[]);
    setAllEmployees(usersRes.documents as unknown as AppUser[]);
    setBusy(false);
  }, [date]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const present = useMemo(() => records.filter((r) => r.checkIn), [records]);
  const presentIds = useMemo(() => new Set(present.map((r) => r.userId)), [present]);
  const absent = useMemo(
    () => allEmployees.filter((e) => !presentIds.has(e.$id)),
    [allEmployees, presentIds]
  );

  const totalWorkedMinutesToday = present.reduce((s, r) => s + (r.workedMinutes || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div />
        <div>
          <label className="label">اختر اليوم</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input w-auto"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 text-center">
          <div className="text-2xl font-bold text-ok">{present.length}</div>
          <div className="text-xs text-ink/50 mt-1">عدد الحاضرين</div>
        </div>
        <div className="card p-5 text-center">
          <div className="text-2xl font-bold text-danger">{absent.length}</div>
          <div className="text-xs text-ink/50 mt-1">عدد الغائبين</div>
        </div>
        <div className="card p-5 text-center">
          <div className="text-2xl font-bold text-brand-600">{formatDuration(totalWorkedMinutesToday)}</div>
          <div className="text-xs text-ink/50 mt-1">إجمالي ساعات العمل اليوم</div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-sm mb-4">جدول الحضور والانصراف — {date}</h2>
        {busy ? (
          <p className="text-sm text-ink/40">جاري التحميل…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="text-ink/50 border-b border-line">
                  <th className="py-2 font-medium">الموظف</th>
                  <th className="py-2 font-medium">وقت الحضور</th>
                  <th className="py-2 font-medium">وقت الانصراف</th>
                  <th className="py-2 font-medium">عدد الساعات</th>
                  <th className="py-2 font-medium">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {present.map((r) => (
                  <tr key={r.$id} className="border-b border-line last:border-0">
                    <td className="py-2.5">{r.userName}</td>
                    <td className="py-2.5">{fmtTime(r.checkIn)}</td>
                    <td className="py-2.5">{fmtTime(r.checkOut)}</td>
                    <td className="py-2.5 font-semibold">{formatDuration(r.workedMinutes)}</td>
                    <td className="py-2.5">
                      <span
                        className={`badge ${
                          r.status === "present" ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"
                        }`}
                      >
                        {r.status === "present" ? "انصرف" : "في العمل الآن"}
                      </span>
                    </td>
                  </tr>
                ))}
                {absent.map((e) => (
                  <tr key={e.$id} className="border-b border-line last:border-0 opacity-60">
                    <td className="py-2.5">{e.fullName}</td>
                    <td className="py-2.5">—</td>
                    <td className="py-2.5">—</td>
                    <td className="py-2.5">—</td>
                    <td className="py-2.5">
                      <span className="badge bg-danger/10 text-danger">غائب</span>
                    </td>
                  </tr>
                ))}
                {present.length === 0 && absent.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-ink/40">
                      لا يوجد موظفون مسجّلون بعد
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// تبويب الرواتب — شبيه بشيت إكسل، حساب تلقائي بناءً على الساعات الفعلية
// ============================================================
interface PayrollRow {
  user: AppUser;
  totalMinutes: number;
  daysPresent: number;
}

function monthRange(month: string) {
  // month بصيغة "YYYY-MM"
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-01`;
  const lastDay = new Date(y, m, 0).getDate(); // اليوم الأخير في الشهر
  const end = `${month}-${String(lastDay).padStart(2, "0")}`;
  return { start, end, daysInMonth: lastDay };
}

function PayrollTab() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    const { start, end } = monthRange(month);

    const usersRes = await databases.listDocuments(DB_ID, COL_USERS, [
      Query.equal("role", "employee"),
      Query.limit(500),
    ]);
    const employees = usersRes.documents as unknown as AppUser[];

    const results: PayrollRow[] = [];
    for (const user of employees) {
      const attRes = await databases.listDocuments(DB_ID, COL_ATTENDANCE, [
        Query.equal("userId", user.$id),
        Query.greaterThanEqual("date", start),
        Query.lessThanEqual("date", end),
        Query.limit(100),
      ]);
      const records = attRes.documents as unknown as AttendanceRecord[];
      const totalMinutes = records.reduce((s, r) => s + (r.workedMinutes || 0), 0);
      const daysPresent = records.filter((r) => r.status === "present" || r.status === "in_progress").length;
      results.push({ user, totalMinutes, daysPresent });
    }
    results.sort((a, b) => {
      const aNeeds = a.user.monthlySalary ? 0 : 1;
      const bNeeds = b.user.monthlySalary ? 0 : 1;
      if (aNeeds !== bNeeds) return bNeeds - aNeeds;
      return a.user.fullName.localeCompare(b.user.fullName, "ar");
    });
    setRows(results);
    setBusy(false);
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSalarySettings(userId: string, monthlySalary: number, standardDailyHours: number) {
    setSavingId(userId);
    await databases.updateDocument(DB_ID, COL_USERS, userId, {
      monthlySalary,
      standardDailyHours,
    });
    await load();
    setSavingId(null);
  }

  const totalPayroll = rows.reduce((sum, r) => {
    const salary = r.user.monthlySalary || 0;
    const stdHours = r.user.standardDailyHours || 9;
    const hourlyRate = stdHours > 0 ? salary / 30 / stdHours : 0;
    const hoursWorked = r.totalMinutes / 60;
    return sum + hourlyRate * hoursWorked;
  }, 0);

  const employeesNeedingSalary = rows.filter((r) => !r.user.monthlySalary).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-semibold text-sm">ملخص رواتب الموظفين</h2>
          <p className="text-xs text-ink/40 mt-1">
            طريقة الحساب: الراتب الشهري ÷ 30 يوم = الأجر اليومي، ÷ عدد ساعات العمل المعياري = أجر الساعة، × عدد الساعات الفعلية المسجّلة = الراتب المستحق
          </p>
        </div>
        <div>
          <label className="label">الشهر</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="input w-auto" />
        </div>
      </div>

      <div className="card p-5 text-center">
        <div className="text-2xl font-bold text-brand-600">{totalPayroll.toLocaleString("ar-EG", { maximumFractionDigits: 2 })} جنيه</div>
        <div className="text-xs text-ink/50 mt-1">إجمالي الرواتب المستحقة هذا الشهر</div>
      </div>

      {employeesNeedingSalary > 0 && (
        <div className="text-sm text-warn bg-warn/10 border border-warn/20 rounded-xl px-4 py-3">
          ⚠️ فيه {employeesNeedingSalary} موظف لسه محتاج تحديد راتبه الشهري (هيظهرلك مُعلَّم بالأصفر تحت)
        </div>
      )}

      <div className="card p-5 overflow-x-auto">
        {busy ? (
          <p className="text-sm text-ink/40">جاري الحساب…</p>
        ) : (
          <table className="w-full text-sm text-right">
            <thead>
              <tr className="text-ink/50 border-b border-line">
                <th className="py-2 font-medium">الموظف</th>
                <th className="py-2 font-medium">الراتب الشهري</th>
                <th className="py-2 font-medium">ساعات العمل المعيارية/اليوم</th>
                <th className="py-2 font-medium">أجر الساعة</th>
                <th className="py-2 font-medium">أيام الحضور</th>
                <th className="py-2 font-medium">إجمالي الساعات الفعلية</th>
                <th className="py-2 font-medium">الراتب المستحق</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <PayrollRowView
                  key={row.user.$id}
                  row={row}
                  saving={savingId === row.user.$id}
                  onSave={(salary, hours) => saveSalarySettings(row.user.$id, salary, hours)}
                />
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-ink/40">
                    لا يوجد موظفون بعد
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function PayrollRowView({
  row,
  saving,
  onSave,
}: {
  row: PayrollRow;
  saving: boolean;
  onSave: (salary: number, hours: number) => void;
}) {
  const [salary, setSalary] = useState(String(row.user.monthlySalary ?? 0));
  const [stdHours, setStdHours] = useState(String(row.user.standardDailyHours ?? 9));

  const salaryNum = parseFloat(salary) || 0;
  const hoursNum = parseFloat(stdHours) || 9;
  const hourlyRate = hoursNum > 0 ? salaryNum / 30 / hoursNum : 0;
  const hoursWorked = row.totalMinutes / 60;
  const duePay = hourlyRate * hoursWorked;

  const changed = salaryNum !== (row.user.monthlySalary ?? 0) || hoursNum !== (row.user.standardDailyHours ?? 9);

  const needsSalary = !row.user.monthlySalary;

  return (
    <tr className={`border-b border-line last:border-0 ${needsSalary ? "bg-warn/5" : ""}`}>
      <td className="py-2.5">
        <div className="flex items-center gap-2">
          <span>{row.user.fullName}</span>
          {needsSalary && <span className="badge bg-warn/10 text-warn !py-0.5 !px-2">محتاج تحديد الراتب</span>}
        </div>
      </td>
      <td className="py-2.5">
        <div className="flex items-center gap-1">
          <input
            type="number"
            step="0.01"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            className="input !py-1.5 !w-28"
          />
          <span className="text-xs text-ink/40">ج.م</span>
        </div>
      </td>
      <td className="py-2.5">
        <input
          type="number"
          step="0.5"
          value={stdHours}
          onChange={(e) => setStdHours(e.target.value)}
          className="input !py-1.5 !w-20"
        />
      </td>
      <td className="py-2.5 text-ink/60">{hourlyRate.toFixed(3)} ج.م</td>
      <td className="py-2.5">{row.daysPresent}</td>
      <td className="py-2.5">{hoursWorked.toFixed(2)} ساعة</td>
      <td className="py-2.5 font-semibold text-brand-600">{duePay.toLocaleString("ar-EG", { maximumFractionDigits: 2 })} ج.م</td>
      <td className="py-2.5">
        {changed && (
          <button
            onClick={() => onSave(salaryNum, hoursNum)}
            disabled={saving}
            className="btn-ghost !py-1 !px-2 text-xs"
          >
            {saving ? "جاري الحفظ…" : "حفظ"}
          </button>
        )}
      </td>
    </tr>
  );
}

