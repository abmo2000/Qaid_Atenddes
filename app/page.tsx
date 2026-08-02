"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useSession";

export default function HomePage() {
  const { loading, authUser, profile } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!authUser) {
      router.replace("/login");
      return;
    }
    if (!profile) {
      router.replace("/login?err=no-profile");
      return;
    }
    if (profile.role === "employee") router.replace("/employee");
    else if (profile.role === "hr") router.replace("/hr");
    else if (profile.role === "superadmin") router.replace("/admin");
  }, [loading, authUser, profile, router]);

  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="text-ink/50 text-sm">جاري التحميل…</div>
    </main>
  );
}
