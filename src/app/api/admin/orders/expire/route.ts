import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { expireOverdueQrOrders, QR_PAYMENT_TIMEOUT_MINUTES } from "@/lib/server/order-expiration";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const headerSecret = request.headers.get("x-cron-secret")?.trim();
  const authorizedByCron = Boolean(cronSecret && headerSecret && headerSecret === cronSecret);

  if (!authorizedByCron) {
    try {
      await requireAdmin();
    } catch {
      return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 403 });
    }
  }

  const db = getDb();
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const result = await expireOverdueQrOrders(db);
  return NextResponse.json({
    ok: true,
    timeoutMinutes: QR_PAYMENT_TIMEOUT_MINUTES,
    ...result
  });
}
