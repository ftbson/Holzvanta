// app/api/orders/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { cookies } from "next/headers";
import { verifyAdminToken } from "@/lib/admin-auth";

// GET : Récupérer toutes les commandes pour la page admin
export async function GET() {
  try {
    const token = (await cookies()).get("admin_token")?.value;
    if (!verifyAdminToken(token)) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
    const allOrders = await db.select().from(orders);
    return NextResponse.json(allOrders);
  } catch (error) {
    console.error("Erreur lors du chargement des commandes :", error);
    return NextResponse.json(
      { error: "Fehler beim Laden der Bestellungen" },
      { status: 500 },
    );
  }
}
