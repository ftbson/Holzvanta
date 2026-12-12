import { desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminNotifications } from "@/lib/schema";
import { verifyAdminToken } from "@/lib/admin-auth";

async function isAdmin() {
  return (
    verifyAdminToken((await cookies()).get("admin_token")?.value)
  );
}

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });
  }
  const notifications = await db
    .select()
    .from(adminNotifications)
    .orderBy(desc(adminNotifications.createdAt));
  const unreadCount = notifications.filter((item) => !item.readAt).length;
  return NextResponse.json({ notifications, unreadCount }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PATCH(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });
  }
  const body = await request.json();
  const readAt = new Date().toISOString();
  if (body.all === true) {
    await db.update(adminNotifications).set({ readAt });
  } else if (typeof body.id === "string") {
    await db
      .update(adminNotifications)
      .set({ readAt })
      .where(eq(adminNotifications.id, body.id));
  } else {
    return NextResponse.json({ error: "Ungültige Benachrichtigung." }, { status: 400 });
  }
  return NextResponse.json({ success: true });
}
