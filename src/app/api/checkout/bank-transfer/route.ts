import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminNotifications, orders, orderStatusHistory } from "@/lib/schema";
import { productsData } from "@/data/products";
import { getBankTransferSettings } from "@/lib/bank-transfer";
import { sendOrderConfirmation } from "@/lib/order-mail";

export async function POST(request: Request) {
  try {
    const { customer, items } = await request.json();
    const bankDetails = await getBankTransferSettings();
    if (!bankDetails.enabled || !bankDetails.accountName || !bankDetails.iban) {
      return NextResponse.json(
        { error: "Die Banküberweisung ist derzeit nicht verfügbar." },
        { status: 503 },
      );
    }

    const requiredCustomerFields = [
      "firstName",
      "lastName",
      "country",
      "streetAddress",
      "whatsapp",
      "email",
    ] as const;
    if (
      requiredCustomerFields.some(
        (field) =>
          typeof customer?.[field] !== "string" ||
          customer[field].trim().length === 0,
      ) ||
      typeof customer.email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())
    ) {
      return NextResponse.json(
        { error: "Die Angaben sind ungültig." },
        { status: 400 },
      );
    }

    const validItems = Array.isArray(items)
      ? items
          .map((item) => ({
            product: productsData.find((candidate) => candidate.id === item.id),
            quantity: item.quantity,
          }))
          .filter(
            (item) =>
              item.product &&
              Number.isInteger(item.quantity) &&
              item.quantity > 0 &&
              item.quantity <= 99,
          )
      : [];
    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "Die Bestellung enthält keine gültigen Artikel." },
        { status: 400 },
      );
    }

    const idempotencyKey =
      request.headers.get("x-idempotency-key")?.trim() || null;
    if (idempotencyKey) {
      const [existing] = await db
        .select()
        .from(orders)
        .where(eq(orders.idempotencyKey, idempotencyKey))
        .limit(1);
      if (existing) {
        return NextResponse.json({
          orderId: existing.id,
          grandTotal: existing.grandTotal,
          trackingToken: existing.trackingToken,
          bankDetails: {
            accountName: bankDetails.accountName,
            iban: bankDetails.iban,
            bic: bankDetails.bic,
          },
        });
      }
    }

    const normalizedItems = validItems.map(({ product, quantity }) => ({
      id: product!.id,
      title: product!.title,
      unitPrice: product!.price,
      quantity,
    }));
    const subtotal = normalizedItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0,
    );
    const shippingCost = subtotal > 150 ? 0 : 15;
    const grandTotal = Number((subtotal + shippingCost).toFixed(2));
    const orderId = `WW${Date.now()}${Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, "0")}`;
    const trackingToken = randomUUID();
    const createdAt = new Date().toISOString();

    await db.insert(orders).values({
      id: orderId,
      firstName: customer.firstName.trim(),
      lastName: customer.lastName.trim(),
      country: customer.country.trim(),
      streetAddress: customer.streetAddress.trim(),
      whatsapp: customer.whatsapp.trim(),
      email: customer.email.trim(),
      subtotal: Number(subtotal.toFixed(2)),
      shippingCost,
      grandTotal,
      status: "pending",
      paymentMethod: "bank_transfer",
      paymentStatus: "pending",
      itemsJson: JSON.stringify(normalizedItems),
      trackingToken,
      idempotencyKey,
      createdAt,
    });
    await db.insert(orderStatusHistory).values({
      id: randomUUID(),
      orderId,
      field: "payment_status",
      fromValue: null,
      toValue: "pending",
      createdAt,
    });
    await db.insert(adminNotifications).values({
      id: randomUUID(),
      type: "new_order",
      orderId,
      title: "Nouvelle commande reçue",
      message: `${customer.firstName.trim()} ${customer.lastName.trim()} · ${formatEuros(grandTotal)} · ${formatDate(createdAt)}`,
      createdAt,
    });

    const trackingUrl = `${new URL(request.url).origin}/suivi/${trackingToken}`;
    await sendOrderConfirmation({
      email: customer.email.trim(),
      customerName: `${customer.firstName.trim()} ${customer.lastName.trim()}`,
      orderId,
      createdAt,
      items: normalizedItems,
      total: grandTotal,
      bankDetails: {
        accountName: bankDetails.accountName,
        iban: bankDetails.iban,
        bic: bankDetails.bic,
      },
      trackingUrl,
    });

    return NextResponse.json({
      orderId,
      grandTotal,
      trackingToken,
      bankDetails: {
        accountName: bankDetails.accountName,
        iban: bankDetails.iban,
        bic: bankDetails.bic,
      },
    });
  } catch (error) {
    console.error("Fehler bei der Banküberweisung:", error);
    return NextResponse.json(
      { error: "Die Bestellung konnte nicht registriert werden." },
      { status: 500 },
    );
  }
}

function formatEuros(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
