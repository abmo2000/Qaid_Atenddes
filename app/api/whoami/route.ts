import { NextRequest, NextResponse } from "next/server";

// ============================================================
// Important note:
// Web browsers do not allow websites to read the WiFi network name (SSID)
// directly for security and privacy reasons. The best client-side check
// is comparing the office public IP seen by the browser with the office
// public IP configured by the admin. This route returns the request IP as
// observed by the server.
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
