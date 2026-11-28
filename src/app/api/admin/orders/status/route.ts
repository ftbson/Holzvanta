import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";

const allowedStatuses = ["pending", "paid", "shipped", "cancelled"] as const;

export async function PATCH(request: Request) {
  if ((await cookies()).get("admin_token")?.value !== "authenticated_admin_holz_session") {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const status = body.status;
    if (!orderId || !allowedStatuses.includes(status)) {
      return NextResponse.json({ error: "Commande ou statut invalide." }, { status: 400 });
    }

    const updated = await db.update(orders).set({ status }).where(eq(orders.id, orderId)).returning({ id: orders.id });
    if (updated.length === 0) {
      return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
    }
    return NextResponse.json({ orderId, status });
  } catch (error) {
    console.error("Erreur lors de la modification du statut :", error);
    return NextResponse.json({ error: "Impossible de modifier le statut." }, { status: 500 });
  }
}
