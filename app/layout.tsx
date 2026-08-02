import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "قيد | نظام حضور الموظفين",
  description: "نظام تسجيل حضور وانصراف الموظفين مع التحقق من الموقع الجغرافي وشبكة المكتب",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
