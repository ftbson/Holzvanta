import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders, orderStatusHistory, paymentProofs } from "@/lib/schema";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.trackingToken, token))
    .limit(1);
  if (!order) {
    return NextResponse.json(
      { error: "Der Bestell-Tracking-Link ist ungültig." },
      { status: 404 },
    );
  }

  const history = await db
    .select()
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, order.id));
  const [proof] = await db
    .select({ status: paymentProofs.status })
    .from(paymentProofs)
    .where(eq(paymentProofs.orderId, order.id))
    .limit(1);

  return NextResponse.json({
    order: {
      id: order.id,
      createdAt: order.createdAt,
      firstName: order.firstName,
      lastName: order.lastName,
      items: JSON.parse(order.itemsJson || "[]"),
      subtotal: order.subtotal,
      shippingCost: order.shippingCost,
      grandTotal: order.grandTotal,
      paymentMethod: "bank_transfer",
      paymentStatus: order.paymentStatus,
      status: order.status,
      trackingNumber: order.trackingNumber,
      proofStatus: proof?.status || null,
    },
    history,
  }, { headers: { "Cache-Control": "no-store" } });
}
