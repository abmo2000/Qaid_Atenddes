import { NextRequest, NextResponse } from "next/server";

// ============================================================
// ملاحظة مهمة:
// متصفحات الويب لا تسمح لأي موقع بقراءة اسم شبكة الـ WiFi (SSID) مباشرة
// لأسباب أمنية (خصوصية الشبكات المحيطة بالمستخدم). لذلك أقصى تحقق ممكن
// تقنيًا من داخل المتصفح هو مطابقة "الـ IP العام" الذي يخرج به إنترنت
// المكتب على الراوتر. هذا الـ Route يرجّع IP الطلب كما يراه السيرفر.
// ============================================================
export async function GET(req: NextRequest) {
  const forwardedFor = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const ip =
    forwardedFor?.split(",")[0].trim() ||
    realIp ||
    req.headers.get("cf-connecting-ip") ||
    "unknown";

  return NextResponse.json({ ip });
}
