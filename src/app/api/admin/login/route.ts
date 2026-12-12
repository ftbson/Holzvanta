// app/api/admin/login/route.ts
import { NextResponse } from "next/server";
import { createAdminToken } from "@/lib/admin-auth";
import { timingSafeEqual } from "node:crypto";

function credentialsMatch(received: unknown, expected: string) {
  if (typeof received !== "string") return false;
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();

    // Vérification des identifiants
    const adminUsername = process.env.ADMIN_USERNAME || "Admin";
    const adminPassword = process.env.ADMIN_PASSWORD || "AdminHolz";
    if (
      credentialsMatch(username, adminUsername) &&
      credentialsMatch(password, adminPassword)
    ) {
      const response = NextResponse.json({ success: true });

      // Définition d'un cookie de session sécurisé HTTP-only
      response.cookies.set({
        name: "admin_token",
        value: createAdminToken(),
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 60 * 60 * 24, // Valide 24 heures
        path: "/",
      });

      return response;
    }

    return NextResponse.json(
      { error: "Ungültiger Benutzername oder Passwort" },
      { status: 401 }
    );
  } catch (error) {
    return NextResponse.json({ error: "Serverfehler" }, { status: 500 });
  }
}