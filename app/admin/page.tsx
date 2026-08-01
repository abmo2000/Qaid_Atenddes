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
        Loading...
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <Topbar profile={profile} onLogout={logout} />

      <div className="max-w-5xl mx-auto px-5 py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold">Super Admin Dashboard</h1>
          <p className="text-ink/50 text-sm mt-1">Manage offices, employees, and attendance records</p>
        </div>

        <div className="flex gap-2 border-b border-line">
          {[
            { id: "offices", label: "Offices" },
            { id: "employees", label: "Employees" },
            { id: "edit-attendance", label: "Edit Attendance" },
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
// Offices tab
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
      setMsg("Unable to get current location. Make sure location permission is enabled in the browser.");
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
      setMsg("Office added successfully.");
      await load();
    } catch (err: any) {
      setMsg(err?.message || "An error occurred while adding the office.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteOffice(id: string) {
    if (!confirm("Do you want to delete this office?")) return;
    await databases.deleteDocument(DB_ID, COL_OFFICES, id);
    await load();
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card p-5">
        <h2 className="font-semibold text-sm mb-4">Add New Office</h2>
        <form onSubmit={addOffice} className="space-y-3">
          <div>
            <label className="label">Office name</label>
            <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Latitude</label>
              <input required className="input" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
            </div>
            <div>
              <label className="label">Longitude</label>
              <input required className="input" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
            </div>
          </div>
          <button type="button" onClick={useCurrentLocation} className="btn-ghost text-xs w-full">
            Use my current location (if you are at the office now)
          </button>
          <div>
            <label className="label">Allowed radius (meters)</label>
            <input required type="number" className="input" value={form.radiusMeters} onChange={(e) => setForm({ ...form, radiusMeters: e.target.value })} />
          </div>
          <div>
            <label className="label">Wi-Fi SSID (for reference only)</label>
            <input required className="input" value={form.wifiSsid} onChange={(e) => setForm({ ...form, wifiSsid: e.target.value })} />
          </div>
          <div>
            <label className="label">Office public IP</label>
            <input required className="input" placeholder="Example: 41.65.12.9" value={form.wifiPublicIp} onChange={(e) => setForm({ ...form, wifiPublicIp: e.target.value })} />
            <p className="text-[11px] text-ink/40 mt-1">
              You can find it by opening a site like whatismyipaddress.com from inside the office network.
            </p>
          </div>

          {msg && <p className="text-xs text-brand-600">{msg}</p>}

          <button disabled={busy} className="btn-primary w-full">
            {busy ? "Adding..." : "Add office"}
          </button>
        </form>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-sm mb-4">Current offices ({offices.length})</h2>
        <div className="space-y-3">
          {offices.map((o) => (
            <div key={o.$id} className="border border-line rounded-xl p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{o.name}</span>
                <button onClick={() => deleteOffice(o.$id)} className="text-danger text-xs hover:underline">
                  Delete
                </button>
              </div>
              <div className="text-xs text-ink/50 mt-1 space-y-0.5">
                <div>Coordinates: {o.latitude}, {o.longitude}</div>
                <div>Allowed radius: {o.radiusMeters} meters</div>
                <div>Wi-Fi: {o.wifiSsid}</div>
                <div>IP: {o.wifiPublicIp}</div>
              </div>
            </div>
          ))}
          {offices.length === 0 && <p className="text-sm text-ink/40">No offices yet</p>}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Employees tab
// ============================================================
function EmployeesTab() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-sm">Employees ({users.length})</h2>
        <p className="text-[11px] text-ink/40">
          Note: New employee Auth accounts are created in the Appwrite Console. Their profile is then created automatically here by the included script (scripts/seed.mjs) or manually in the database.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead>
            <tr className="text-ink/50 border-b border-line">
              <th className="py-2 font-medium">Name</th>
              <th className="py-2 font-medium">Email</th>
              <th className="py-2 font-medium">Role</th>
              <th className="py-2 font-medium">Office</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.$id} className="border-b border-line last:border-0">
                <td className="py-2.5">{u.fullName}</td>
                <td className="py-2.5 text-ink/60">{u.email}</td>
                <td className="py-2.5">
                  <select
                    disabled={busy}
                    value={u.role}
                    onChange={(e) => updateUser(u.$id, { role: e.target.value as any })}
                    className="input !py-1.5 !w-auto"
                  >
                    <option value="employee">Employee</option>
                    <option value="hr">HR</option>
                    <option value="superadmin">Super Admin</option>
                  </select>
                </td>
                <td className="py-2.5">
                  <select
                    disabled={busy}
                    value={u.officeId || ""}
                    onChange={(e) => updateUser(u.$id, { officeId: e.target.value })}
                    className="input !py-1.5 !w-auto"
                  >
                    <option value="">— None —</option>
                    {offices.map((o) => (
                      <option key={o.$id} value={o.$id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-ink/40">
                  No employees yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// Edit employee attendance tab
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
      setMsg("Changes saved successfully.");
      await load();
    } catch (err: any) {
      setMsg(err?.message || "An error occurred while saving.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5 max-w-lg">
      <h2 className="font-semibold text-sm mb-4">Edit employee attendance (full access)</h2>
      <div className="space-y-3">
        <div>
          <label className="label">Employee</label>
          <select className="input" value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">Select an employee</option>
            {users.map((u) => (
              <option key={u.$id} value={u.$id}>
                {u.fullName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Date</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Check-in time</label>
            <input type="time" className="input" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
          </div>
          <div>
            <label className="label">Check-out time</label>
            <input type="time" className="input" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
          </div>
        </div>

        {msg && <p className="text-xs text-brand-600">{msg}</p>}

        <button disabled={!userId || busy} onClick={save} className="btn-primary w-full">
          {busy ? "Saving..." : "Save changes"}
        </button>
      </div>
    </div>
  );
}
