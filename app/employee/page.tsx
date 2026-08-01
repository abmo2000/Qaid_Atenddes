"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  databases,
  DB_ID,
  COL_ATTENDANCE,
  ID,
  Query,
  Office,
  AttendanceRecord,
  getOffice,
} from "@/lib/appwrite";
import { useSession } from "@/lib/useSession";
import { getBrowserLocation, isWithinOfficeRadius, distanceInMeters } from "@/lib/geo";
import { isOnOfficeWifi } from "@/lib/wifi-check";
import Topbar from "@/components/Topbar";

type CheckState =
  | { step: "idle" }
  | { step: "checking-location" }
  | { step: "checking-wifi" }
  | { step: "ready" }
  | { step: "error"; message: string };

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (m === 0) return `${h}h`;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

export default function EmployeePage() {
  const { loading, authUser, profile, logout } = useSession();
  const router = useRouter();

  const [office, setOffice] = useState<Office | null>(null);
  const [today, setToday] = useState<AttendanceRecord | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [checkState, setCheckState] = useState<CheckState>({ step: "idle" });
  const [busy, setBusy] = useState(false);
  const [locInfo, setLocInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !authUser) router.replace("/login");
    if (!loading && profile && profile.role !== "employee") router.replace("/");
  }, [loading, authUser, profile, router]);

  const loadData = useCallback(async () => {
    if (!profile) return;
    const off = await getOffice(profile.officeId);
    setOffice(off);

    const res = await databases.listDocuments(DB_ID, COL_ATTENDANCE, [
      Query.equal("userId", profile.$id),
      Query.orderDesc("date"),
      Query.limit(30),
    ]);
    const records = res.documents as unknown as AttendanceRecord[];
    setHistory(records);
    setToday(records.find((r) => r.date === todayStr()) || null);
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-check location and office network when opening the page
  const verifyPresence = useCallback(async (): Promise<{
    ok: boolean;
    lat?: number;
    lng?: number;
  }> => {
    if (!office) {
      setCheckState({ step: "error", message: "No office is linked to your account yet. Contact administration." });
      return { ok: false };
    }

    setCheckState({ step: "checking-location" });
    let pos: GeolocationPosition;
    try {
      pos = await getBrowserLocation();
    } catch (e: any) {
      setCheckState({
        step: "error",
        message: "Unable to access your location. Enable location services and allow the browser.",
      });
      return { ok: false };
    }

    const { latitude, longitude } = pos.coords;
    const dist = Math.round(distanceInMeters(latitude, longitude, office.latitude, office.longitude));
    const withinRadius = isWithinOfficeRadius(
      latitude,
      longitude,
      office.latitude,
      office.longitude,
      office.radiusMeters
    );

    if (!withinRadius) {
      setLocInfo(`You are ${dist} meters from the office (allowed ${office.radiusMeters} meters).`);
      setCheckState({
        step: "error",
        message: `Your current location is outside the office radius. You are approximately ${dist} meters away.`,
      });
      return { ok: false };
    }

    setCheckState({ step: "checking-wifi" });
    const wifiCheck = await isOnOfficeWifi(office.wifiPublicIp);
    if (!wifiCheck.ok) {
      setCheckState({
        step: "error",
        message: `You must be connected to the office network (${office.wifiSsid}) to check in.`,
      });
      return { ok: false };
    }

    setLocInfo(`Inside the office radius (${dist} meters) and connected to the network.`);
    setCheckState({ step: "ready" });
    return { ok: true, lat: latitude, lng: longitude };
  }, [office]);

  useEffect(() => {
    if (office) verifyPresence();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [office]);

  async function handleCheckIn() {
    if (!profile) return;
    setBusy(true);
    const result = await verifyPresence();
    if (!result.ok) {
      setBusy(false);
      return;
    }
    try {
      const doc = await databases.createDocument(DB_ID, COL_ATTENDANCE, ID.unique(), {
        userId: profile.$id,
        userName: profile.fullName,
        officeId: profile.officeId,
        date: todayStr(),
        checkIn: new Date().toISOString(),
        checkOut: null,
        checkInLat: result.lat,
        checkInLng: result.lng,
        status: "in_progress",
        workedMinutes: null,
      });
      setToday(doc as unknown as AttendanceRecord);
      await loadData();
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOut() {
    if (!profile || !today) return;
    setBusy(true);
    const result = await verifyPresence();
    if (!result.ok) {
      setBusy(false);
      return;
    }
    try {
      const checkOutTime = new Date();
      const checkInTime = new Date(today.checkIn as string);
      const workedMinutes = Math.max(
        0,
        Math.round((checkOutTime.getTime() - checkInTime.getTime()) / 60000)
      );

      const updated = await databases.updateDocument(DB_ID, COL_ATTENDANCE, today.$id, {
        checkOut: checkOutTime.toISOString(),
        checkOutLat: result.lat,
        checkOutLng: result.lng,
        status: "present",
        workedMinutes,
      });
      setToday(updated as unknown as AttendanceRecord);
      await loadData();
    } finally {
      setBusy(false);
    }
  }

  if (loading || !profile) {
    return (
      <main className="min-h-screen flex items-center justify-center text-ink/50 text-sm">
        Loading...
      </main>
    );
  }

  const totalDaysPresent = history.filter((h) => h.status === "present").length;
  const totalMinutes = history.reduce((sum, h) => sum + (h.workedMinutes || 0), 0);

  return (
    <main className="min-h-screen">
      <Topbar profile={profile} onLogout={logout} />

      <div className="max-w-3xl mx-auto px-5 py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold">Hello, {profile.fullName.split(" ")[0]}</h1>
          <p className="text-ink/50 text-sm mt-1">
            {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>

        {/* Verification status card */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-2">
            <StatusDot state={checkState.step} />
            <span className="font-semibold text-sm">
              {checkState.step === "checking-location" && "Checking your location..."}
              {checkState.step === "checking-wifi" && "Checking the office network..."}
              {checkState.step === "ready" && "You are in the office — you can check in."}
              {checkState.step === "error" && "Unable to verify office presence."}
              {checkState.step === "idle" && "Waiting for verification..."}
            </span>
          </div>
          {locInfo && checkState.step === "ready" && (
            <p className="text-xs text-ok">{locInfo}</p>
          )}
          {checkState.step === "error" && (
            <p className="text-xs text-danger">{checkState.message}</p>
          )}
          <button onClick={verifyPresence} className="btn-ghost text-xs mt-3 !py-1.5 !px-3">
            Re-check
          </button>
        </div>

        {/* Check-in / check-out controls */}
        <div className="card p-6">
          {!today && (
            <div className="text-center space-y-4">
              <p className="text-sm text-ink/60">You have not checked in today yet.</p>
              <button
                onClick={handleCheckIn}
                disabled={busy || checkState.step !== "ready"}
                className="btn-ok px-8 py-3 text-base"
              >
                Check In
              </button>
            </div>
          )}

          {today && today.status === "in_progress" && (
            <div className="text-center space-y-4">
              <p className="text-sm text-ink/60">
                You checked in today at{" "}
                <span className="font-semibold text-ink">
                  {new Date(today.checkIn as string).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </p>
              <button
                onClick={handleCheckOut}
                disabled={busy || checkState.step !== "ready"}
                className="btn-danger px-8 py-3 text-base"
              >
                Check Out
              </button>
            </div>
          )}

          {today && today.status === "present" && (
            <div className="text-center space-y-1">
              <div className="badge bg-ok/10 text-ok mx-auto">Your check-in and check-out are recorded ✓</div>
              <p className="text-sm text-ink/60 mt-3">
                From{" "}
                <span className="font-semibold text-ink">
                  {new Date(today.checkIn as string).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-ink">
                  {new Date(today.checkOut as string).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </p>
              <p className="text-sm text-brand-600 font-semibold">
                Total hours today: {formatDuration(today.workedMinutes || 0)}
              </p>
            </div>
          )}
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="card p-5 text-center">
            <div className="text-2xl font-bold text-brand-600">{totalDaysPresent}</div>
            <div className="text-xs text-ink/50 mt-1">Days present (last 30 records)</div>
          </div>
          <div className="card p-5 text-center">
            <div className="text-2xl font-bold text-brand-600">{formatDuration(totalMinutes)}</div>
            <div className="text-xs text-ink/50 mt-1">Total work hours</div>
          </div>
        </div>

        {/* Previous attendance history */}
        <div className="card p-5">
          <h2 className="font-semibold text-sm mb-4">Attendance history</h2>
          <div className="space-y-2">
            {history.length === 0 && <p className="text-sm text-ink/40">No records yet</p>}
            {history.map((h) => (
              <div key={h.$id} className="flex items-center justify-between text-sm border-b border-line last:border-0 py-2">
                <span className="text-ink/70">{h.date}</span>
                <span className="text-ink/50">
                  {h.checkIn ? new Date(h.checkIn).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "—"}
                  {" → "}
                  {h.checkOut ? new Date(h.checkOut).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : "Not checked out yet"}
                </span>
                <span className="font-semibold text-ink">{h.workedMinutes ? formatDuration(h.workedMinutes) : "—"}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

function StatusDot({ state }: { state: CheckState["step"] }) {
  const color =
    state === "ready" ? "bg-ok" : state === "error" ? "bg-danger" : "bg-warn animate-pulse";
  return <span className={`w-2.5 h-2.5 rounded-full ${color}`} />;
}
