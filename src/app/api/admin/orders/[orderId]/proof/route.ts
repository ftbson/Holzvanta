import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { paymentProofs } from "@/lib/schema";
import { verifyAdminToken } from "@/lib/admin-auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderId: string }> },
) {
  if (
    !verifyAdminToken((await cookies()).get("admin_token")?.value)
  ) {
    return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });
  }
  const { orderId } = await context.params;
  const [proof] = await db
    .select()
    .from(paymentProofs)
    .where(eq(paymentProofs.orderId, orderId))
    .limit(1);
  if (!proof) {
    return NextResponse.json(
      { error: "Kein Zahlungsnachweis vorhanden." },
      { status: 404 },
    );
  }

  const content = Buffer.from(proof.contentBase64, "base64");
  return new NextResponse(content, {
    headers: {
      "Content-Type": proof.mimeType,
      "Content-Disposition": `inline; filename="${proof.fileName.replaceAll('"', "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
