import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  adminNotifications,
  orders,
  paymentProofs,
} from "@/lib/schema";

const MAX_SIZE = 5 * 1024 * 1024;

export async function POST(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
) {
  try {
    const { orderId } = await context.params;
    const form = await request.formData();
    const trackingToken = String(form.get("trackingToken") || "");
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Bitte wählen Sie einen Zahlungsnachweis aus." },
        { status: 400 },
      );
    }
    if (file.size === 0 || file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Die Datei darf maximal 5 MB groß sein." },
        { status: 400 },
      );
    }

    const allowedTypes: Record<string, string[]> = {
      "application/pdf": ["255044462d"],
      "image/jpeg": ["ffd8ff"],
      "image/png": ["89504e47"],
    };
    const mimeType = file.type.toLowerCase();
    if (!(mimeType in allowedTypes)) {
      return NextResponse.json(
        { error: "Nur PDF-, JPG-, JPEG- oder PNG-Dateien sind erlaubt." },
        { status: 400 },
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const signature = Array.from(bytes.slice(0, 4))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    if (!allowedTypes[mimeType].some((prefix) => signature.startsWith(prefix))) {
      return NextResponse.json(
        { error: "Der Dateiinhalt entspricht nicht dem ausgewählten Format." },
        { status: 400 },
      );
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!order || order.trackingToken !== trackingToken) {
      return NextResponse.json(
        { error: "Die Bestellung oder der sichere Freigabe-Code ist ungültig." },
        { status: 404 },
      );
    }

    const submittedAt = new Date().toISOString();
    const existingProof = await db
      .select({ id: paymentProofs.id })
      .from(paymentProofs)
      .where(eq(paymentProofs.orderId, orderId))
      .limit(1);

    const proofId = existingProof[0]?.id || randomUUID();
    if (existingProof[0]) {
      await db
        .update(paymentProofs)
        .set({
          fileName: file.name,
          mimeType,
          size: file.size,
          contentBase64: Buffer.from(bytes).toString("base64"),
          status: "submitted",
          rejectionReason: null,
          submittedAt,
        })
        .where(eq(paymentProofs.id, proofId));
    } else {
      await db.insert(paymentProofs).values({
        id: proofId,
        orderId,
        fileName: file.name,
        mimeType,
        size: file.size,
        contentBase64: Buffer.from(bytes).toString("base64"),
        status: "submitted",
        submittedAt,
      });
    }

    await db
      .update(orders)
      .set({ paymentStatus: "proof_submitted" })
      .where(eq(orders.id, orderId));

    if (!existingProof[0]) {
      await db.insert(adminNotifications).values({
        id: randomUUID(),
        type: "payment_proof",
        orderId,
        title: "Preuve de paiement reçue",
        message: `${order.firstName} ${order.lastName} · ${formatEuros(order.grandTotal)} · ${formatDate(submittedAt)} · ${truncateFileName(file.name)}`,
        createdAt: submittedAt,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Ihr Zahlungsnachweis wurde erfolgreich übermittelt.",
    });
  } catch (error) {
    console.error("Fehler beim Hochladen des Zahlungsnachweises:", error);
    return NextResponse.json(
      { error: "Der Zahlungsnachweis konnte nicht gespeichert werden." },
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

function truncateFileName(fileName: string) {
  if (fileName.length <= 32) return fileName;
  const extensionIndex = fileName.lastIndexOf(".");
  if (extensionIndex > 0) {
    const extension = fileName.slice(extensionIndex);
    return `${fileName.slice(0, 28 - extension.length)}...${extension}`;
  }
  return `${fileName.slice(0, 29)}...`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
