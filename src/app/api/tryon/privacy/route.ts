import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const runtime = "nodejs";

const RETENTION_DAYS = Math.max(1, Number(process.env.TRYON_RETENTION_DAYS ?? "30") || 30);

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  }
  const db = getDb();
  if (!db) {
    return NextResponse.json({
      retentionDays: RETENTION_DAYS,
      storedResultCount: 0,
      policy: "Ảnh gốc chỉ lưu cục bộ trên trình duyệt; ảnh kết quả trên máy chủ tự động xóa sau 30 ngày hoặc khi bạn bấm xóa."
    });
  }

  const storedResultCount = await db.tryOnSession.count({
    where: {
      userId: user.id,
      OR: [{ resultUrl: { not: null } }, { personImageHash: { not: null } }]
    }
  });

  return NextResponse.json({
    retentionDays: RETENTION_DAYS,
    storedResultCount,
    policy: `Ảnh gốc chỉ lưu tạm trong trình duyệt của bạn (không lưu vĩnh viễn trên máy chủ). Ảnh kết quả thử đồ được tự động xóa sau ${RETENTION_DAYS} ngày hoặc xóa ngay theo yêu cầu.`
  });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập để xóa dữ liệu ảnh thử đồ." }, { status: 401 });
  }
  const db = getDb();
  if (!db) {
    return NextResponse.json({ deleted: true, clearedSessions: 0 });
  }

  const updated = await db.tryOnSession.updateMany({
    where: {
      userId: user.id,
      OR: [{ resultUrl: { not: null } }, { personImageHash: { not: null } }]
    },
    data: {
      resultUrl: null,
      personImageHash: null
    }
  });

  return NextResponse.json({
    deleted: true,
    clearedSessions: updated.count
  });
}
