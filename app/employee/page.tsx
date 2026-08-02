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
  return `${h} ساعة${m ? ` و ${m} دقيقة` : ""}`;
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

  // التحقق التلقائي من الموقع الجغرافي وشبكة المكتب عند فتح الصفحة
  const verifyPresence = useCallback(async (): Promise<{
    ok: boolean;
    lat?: number;
    lng?: number;
  }> => {
    if (!office) {
      setCheckState({ step: "error", message: "لا يوجد مكتب مرتبط بحسابك بعد. تواصل مع الإدارة." });
      return { ok: false };
    }

    setCheckState({ step: "checking-location" });
    let pos: GeolocationPosition;
    try {
      pos = await getBrowserLocation();
    } catch (e: any) {
      setCheckState({
        step: "error",
        message: "لم نتمكن من الوصول لموقعك الجغرافي. فعّل خدمة الموقع وامنح المتصفح الإذن.",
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
      setLocInfo(`أنت على بعد ${dist} متر من المكتب (المسموح به ${office.radiusMeters} متر)`);
      setCheckState({
        step: "error",
        message: `موقعك الحالي خارج نطاق المكتب. أنت على بعد ${dist} متر تقريبًا.`,
      });
      return { ok: false };
    }

    setCheckState({ step: "checking-wifi" });
    const wifiCheck = await isOnOfficeWifi(office.wifiPublicIp);
    if (!wifiCheck.ok) {
      setCheckState({
        step: "error",
        message: `يجب أن تكون متصلاً بشبكة إنترنت المكتب (${office.wifiSsid}) لتسجيل الحضور.`,
      });
      return { ok: false };
    }

    setLocInfo(`داخل نطاق المكتب (${dist} متر) ومتصل بشبكته`);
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
        جاري التحميل…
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
          <h1 className="text-xl font-bold">أهلاً، {profile.fullName.split(" ")[0]}</h1>
          <p className="text-ink/50 text-sm mt-1">
            {new Date().toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>

        {/* بطاقة حالة التحقق */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-2">
            <StatusDot state={checkState.step} />
            <span className="font-semibold text-sm">
              {checkState.step === "checking-location" && "جاري التحقق من موقعك الجغرافي…"}
              {checkState.step === "checking-wifi" && "جاري التحقق من شبكة المكتب…"}
              {checkState.step === "ready" && "أنت في المكتب — يمكنك تسجيل الحضور"}
              {checkState.step === "error" && "تعذّر التحقق من وجودك بالمكتب"}
              {checkState.step === "idle" && "بانتظار التحقق…"}
            </span>
          </div>
          {locInfo && checkState.step === "ready" && (
            <p className="text-xs text-ok">{locInfo}</p>
          )}
          {checkState.step === "error" && (
            <p className="text-xs text-danger">{checkState.message}</p>
          )}
          <button onClick={verifyPresence} className="btn-ghost text-xs mt-3 !py-1.5 !px-3">
            إعادة التحقق
          </button>
        </div>

        {/* أزرار الحضور / الانصراف */}
        <div className="card p-6">
          {!today && (
            <div className="text-center space-y-4">
              <p className="text-sm text-ink/60">لم تسجل حضورك اليوم بعد</p>
              <button
                onClick={handleCheckIn}
                disabled={busy || checkState.step !== "ready"}
                className="btn-ok px-8 py-3 text-base"
              >
                تسجيل حضور
              </button>
            </div>
          )}

          {today && today.status === "in_progress" && (
            <div className="text-center space-y-4">
              <p className="text-sm text-ink/60">
                تم تسجيل حضورك اليوم الساعة{" "}
                <span className="font-semibold text-ink">
                  {new Date(today.checkIn as string).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </p>
              <button
                onClick={handleCheckOut}
                disabled={busy || checkState.step !== "ready"}
                className="btn-danger px-8 py-3 text-base"
              >
                تسجيل انصراف
              </button>
            </div>
          )}

          {today && today.status === "present" && (
            <div className="text-center space-y-1">
              <div className="badge bg-ok/10 text-ok mx-auto">تم تسجيل حضورك وانصرافك اليوم ✓</div>
              <p className="text-sm text-ink/60 mt-3">
                من{" "}
                <span className="font-semibold text-ink">
                  {new Date(today.checkIn as string).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                </span>{" "}
                إلى{" "}
                <span className="font-semibold text-ink">
                  {new Date(today.checkOut as string).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </p>
              <p className="text-sm text-brand-600 font-semibold">
                إجمالي ساعات اليوم: {formatDuration(today.workedMinutes || 0)}
              </p>
            </div>
          )}
        </div>

        {/* إحصائيات مختصرة */}
        <div className="grid grid-cols-2 gap-4">
          <div className="card p-5 text-center">
            <div className="text-2xl font-bold text-brand-600">{totalDaysPresent}</div>
            <div className="text-xs text-ink/50 mt-1">عدد أيام الحضور (آخر 30 سجل)</div>
          </div>
          <div className="card p-5 text-center">
            <div className="text-2xl font-bold text-brand-600">{formatDuration(totalMinutes)}</div>
            <div className="text-xs text-ink/50 mt-1">إجمالي ساعات العمل</div>
          </div>
        </div>

        {/* سجل الأيام السابقة */}
        <div className="card p-5">
          <h2 className="font-semibold text-sm mb-4">سجل الحضور</h2>
          <div className="space-y-2">
            {history.length === 0 && <p className="text-sm text-ink/40">لا يوجد سجلات بعد</p>}
            {history.map((h) => (
              <div key={h.$id} className="flex items-center justify-between text-sm border-b border-line last:border-0 py-2">
                <span className="text-ink/70">{h.date}</span>
                <span className="text-ink/50">
                  {h.checkIn ? new Date(h.checkIn).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "—"}
                  {" → "}
                  {h.checkOut ? new Date(h.checkOut).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "لم ينصرف بعد"}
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
