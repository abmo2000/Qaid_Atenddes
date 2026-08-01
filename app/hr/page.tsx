"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { databases, DB_ID, COL_ATTENDANCE, COL_USERS, Query, AttendanceRecord, AppUser } from "@/lib/appwrite";
import { useSession } from "@/lib/useSession";
import Topbar from "@/components/Topbar";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDuration(minutes: number | null) {
  if (minutes === null) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (m === 0) return `${h}h`;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

export default function HrPage() {
  const { loading, authUser, profile, logout } = useSession();
  const router = useRouter();

  const [date, setDate] = useState(todayStr());
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [allEmployees, setAllEmployees] = useState<AppUser[]>([]);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!loading && !authUser) router.replace("/login");
    if (!loading && profile && !["hr", "superadmin"].includes(profile.role)) router.replace("/");
  }, [loading, authUser, profile, router]);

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

  if (loading || !profile) {
    return (
      <main className="min-h-screen flex items-center justify-center text-ink/50 text-sm">
        Loading...
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <Topbar profile={profile} onLogout={logout} />

      <div className="max-w-6xl mx-auto px-5 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold">HR Dashboard</h1>
            <p className="text-ink/50 text-sm mt-1">Track employee check-ins and check-outs daily</p>
          </div>
          <div>
            <label className="label">Select date</label>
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
            <div className="text-xs text-ink/50 mt-1">Present</div>
          </div>
          <div className="card p-5 text-center">
            <div className="text-2xl font-bold text-danger">{absent.length}</div>
            <div className="text-xs text-ink/50 mt-1">Absent</div>
          </div>
          <div className="card p-5 text-center">
            <div className="text-2xl font-bold text-brand-600">{formatDuration(totalWorkedMinutesToday)}</div>
            <div className="text-xs text-ink/50 mt-1">Total work hours today</div>
          </div>
        </div>

        {/* Attendance table */}
        <div className="card p-5">
          <h2 className="font-semibold text-sm mb-4">Attendance table — {date}</h2>
          {busy ? (
            <p className="text-sm text-ink/40">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead>
                  <tr className="text-ink/50 border-b border-line">
                    <th className="py-2 font-medium">Employee</th>
                    <th className="py-2 font-medium">Check-in</th>
                    <th className="py-2 font-medium">Check-out</th>
                    <th className="py-2 font-medium">Hours</th>
                    <th className="py-2 font-medium">Status</th>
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
                          {r.status === "present" ? "Checked out" : "Still working"}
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
                        <span className="badge bg-danger/10 text-danger">Absent</span>
                      </td>
                    </tr>
                  ))}
                  {present.length === 0 && absent.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-ink/40">
                        No employees registered yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
