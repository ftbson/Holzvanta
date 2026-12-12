import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { orders, orderStatusHistory, paymentProofs } from "@/lib/schema";
import { sendOrderStatusUpdate } from "@/lib/order-mail";
import { verifyAdminToken } from "@/lib/admin-auth";

const allowedStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
const allowedPaymentStatuses = ["pending", "proof_submitted", "paid", "rejected"] as const;

export async function PATCH(request: Request) {
  if (!verifyAdminToken((await cookies()).get("admin_token")?.value)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const status = typeof body.status === "string" ? body.status : undefined;
    const paymentStatus =
      typeof body.paymentStatus === "string" ? body.paymentStatus : undefined;
    const trackingNumber =
      typeof body.trackingNumber === "string"
        ? body.trackingNumber.trim()
        : undefined;
    if (
      !orderId ||
      (status && !allowedStatuses.includes(status as (typeof allowedStatuses)[number])) ||
      (paymentStatus &&
        !allowedPaymentStatuses.includes(
          paymentStatus as (typeof allowedPaymentStatuses)[number],
        ))
    ) {
      return NextResponse.json({ error: "Commande ou statut invalide." }, { status: 400 });
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!order) {
      return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
    }

    const now = new Date().toISOString();
    const changes: Record<string, string> = {};
    if (status && status !== order.status) changes.status = status;
    if (paymentStatus && paymentStatus !== order.paymentStatus) {
      changes.paymentStatus = paymentStatus;
    }
    if (trackingNumber !== undefined && trackingNumber !== (order.trackingNumber || "")) {
      changes.trackingNumber = trackingNumber;
    }
    if (Object.keys(changes).length === 0) {
      return NextResponse.json({
        orderId,
        status: order.status,
        paymentStatus: order.paymentStatus,
        trackingNumber: order.trackingNumber,
      });
    }

    await db
      .update(orders)
      .set({
        ...(changes.status ? { status: changes.status } : {}),
        ...(changes.paymentStatus ? { paymentStatus: changes.paymentStatus } : {}),
        ...(changes.trackingNumber !== undefined
          ? { trackingNumber: changes.trackingNumber || null }
          : {}),
      })
      .where(eq(orders.id, orderId));

    for (const [field, toValue] of Object.entries(changes)) {
      const fromValue =
        field === "status"
          ? order.status
          : field === "paymentStatus"
            ? order.paymentStatus
            : order.trackingNumber;
      await db.insert(orderStatusHistory).values({
        id: randomUUID(),
        orderId,
        field,
        fromValue,
        toValue,
        createdAt: now,
      });
    }

    if (paymentStatus === "rejected") {
      await db
        .update(paymentProofs)
        .set({
          status: "rejected",
          rejectionReason:
            typeof body.rejectionReason === "string"
              ? body.rejectionReason.trim().slice(0, 500)
              : "Der Nachweis konnte nicht bestätigt werden.",
        })
        .where(eq(paymentProofs.orderId, orderId));
    } else if (paymentStatus === "paid") {
      await db
        .update(paymentProofs)
        .set({ status: "confirmed", rejectionReason: null })
        .where(eq(paymentProofs.orderId, orderId));
    }

    const statusLabels: Record<string, string> = {
      pending: "Zahlung ausstehend",
      proof_submitted: "Zahlungsnachweis eingereicht",
      paid: "Zahlung bestätigt",
      rejected: "Zahlungsnachweis abgelehnt",
      processing: "In Bearbeitung",
      shipped: "Versendet",
      delivered: "Zugestellt",
      cancelled: "Storniert",
    };
    const importantLabel =
      paymentStatus && statusLabels[paymentStatus]
        ? statusLabels[paymentStatus]
        : status && statusLabels[status]
          ? statusLabels[status]
          : "Der Status Ihrer Bestellung wurde aktualisiert";
    const trackingUrl = `${new URL(request.url).origin}/suivi/${order.trackingToken}`;
    await sendOrderStatusUpdate({
      email: order.email,
      customerName: `${order.firstName} ${order.lastName}`,
      orderId,
      subject: `Aktualisierung Ihrer Bestellung ${orderId}`,
      message: `Der neue Status Ihrer Bestellung lautet: ${importantLabel}.`,
      trackingUrl,
    });

    return NextResponse.json({
      orderId,
      status: changes.status || order.status,
      paymentStatus: changes.paymentStatus || order.paymentStatus,
      trackingNumber: changes.trackingNumber ?? order.trackingNumber,
    });
  } catch (error) {
    console.error("Erreur lors de la modification du statut :", error);
    return NextResponse.json({ error: "Impossible de modifier le statut." }, { status: 500 });
  }
}
