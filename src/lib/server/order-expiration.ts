import { Prisma, type PrismaClient } from "@prisma/client";

const parsedTimeout = Number(process.env.QR_PAYMENT_TIMEOUT_MINUTES ?? "15");
export const QR_PAYMENT_TIMEOUT_MINUTES =
  Number.isFinite(parsedTimeout) && parsedTimeout >= 1 ? Math.floor(parsedTimeout) : 15;
export const QR_PAYMENT_TIMEOUT_MS = QR_PAYMENT_TIMEOUT_MINUTES * 60 * 1000;

export function getQrPaymentExpiryDate(createdAt: Date, paymentExpiresAt?: Date | null): Date {
  if (paymentExpiresAt) return paymentExpiresAt;
  return new Date(createdAt.getTime() + QR_PAYMENT_TIMEOUT_MS);
}

export function isQrOrderExpired(
  order: {
    payment: string;
    paymentStatus: string;
    status: string;
    createdAt: Date;
    paymentExpiresAt?: Date | null;
  },
  now = new Date()
): boolean {
  if (order.payment !== "qr") return false;
  if (order.paymentStatus !== "pending") return false;
  if (order.status !== "processing") return false;
  return getQrPaymentExpiryDate(order.createdAt, order.paymentExpiresAt).getTime() <= now.getTime();
}

export async function expireOverdueQrOrders(
  db: PrismaClient,
  options?: { orderId?: string; userId?: string; now?: Date }
): Promise<{ expiredCount: number; expiredIds: string[] }> {
  const now = options?.now ?? new Date();
  const fallbackCutoff = new Date(now.getTime() - QR_PAYMENT_TIMEOUT_MS);

  const candidates = await db.order.findMany({
    where: {
      ...(options?.orderId ? { id: options.orderId } : {}),
      ...(options?.userId ? { userId: options.userId } : {}),
      payment: "qr",
      paymentStatus: "pending",
      status: "processing",
      OR: [
        { paymentExpiresAt: { lte: now } },
        { paymentExpiresAt: null, createdAt: { lte: fallbackCutoff } }
      ]
    },
    select: { id: true },
    take: 50
  });

  if (!candidates.length) {
    return { expiredCount: 0, expiredIds: [] };
  }

  const expiredIds: string[] = [];

  for (const candidate of candidates) {
    try {
      const didExpire = await db.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: candidate.id },
          include: { items: true }
        });

        if (!order || !isQrOrderExpired(order, now) || order.stockRestocked) {
          return false;
        }

        const expiryNote = `[Hệ thống] Tự động hủy do quá hạn thanh toán QR (${QR_PAYMENT_TIMEOUT_MINUTES} phút) và đã hoàn tồn kho.`;
        const nextNote = order.note ? `${order.note}\n${expiryNote}` : expiryNote;

        const claimed = await tx.order.updateMany({
          where: {
            id: order.id,
            status: "processing",
            paymentStatus: "pending",
            stockRestocked: false
          },
          data: {
            status: "cancelled",
            paymentStatus: "failed",
            stockRestocked: true,
            note: nextNote
          }
        });

        if (claimed.count !== 1) return false;

        for (const item of order.items) {
          if (item.variantId) {
            await tx.productVariant.updateMany({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } }
            });
          }
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } }
          });
        }

        if (order.couponCode) {
          await tx.coupon.updateMany({
            where: { code: order.couponCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } }
          });
        }

        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if (didExpire) expiredIds.push(candidate.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        // Another concurrent request is already updating this order (e.g., webhook paid it).
        continue;
      }
      console.warn(`Failed to expire QR order ${candidate.id}:`, error);
    }
  }

  return { expiredCount: expiredIds.length, expiredIds };
}
