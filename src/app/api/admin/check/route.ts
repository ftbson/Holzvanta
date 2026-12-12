// app/api/admin/check/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyAdminToken } from "@/lib/admin-auth";

export async function GET() {
  const cookieStore = await cookies(); // Ajout de "await" ici
  const token = cookieStore.get("admin_token")?.value;

  if (verifyAdminToken(token)) {
    return NextResponse.json({ authenticated: true });
  }

  return NextResponse.json({ authenticated: false }, { status: 401 });
}