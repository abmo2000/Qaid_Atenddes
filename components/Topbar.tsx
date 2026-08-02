"use client";

import { useRouter } from "next/navigation";
import { AppUser } from "@/lib/appwrite";

const ROLE_LABEL: Record<string, string> = {
  employee: "موظف",
  hr: "الموارد البشرية",
  superadmin: "سوبر أدمن",
};

export default function Topbar({
  profile,
  onLogout,
}: {
  profile: AppUser;
  onLogout: () => Promise<void>;
}) {
  const router = useRouter();

  return (
    <header className="border-b border-line bg-white">
      <div className="max-w-6xl mx-auto px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-500 text-white flex items-center justify-center font-bold">
            ق
          </div>
          <div>
            <div className="font-semibold text-sm leading-none">قيد</div>
            <div className="text-xs text-ink/40 mt-0.5">{ROLE_LABEL[profile.role]}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-sm text-ink/70 hidden sm:block">{profile.fullName}</div>
          <button
            onClick={async () => {
              await onLogout();
              router.replace("/login");
            }}
            className="btn-ghost !py-2 !px-3 text-xs"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    </header>
  );
}
