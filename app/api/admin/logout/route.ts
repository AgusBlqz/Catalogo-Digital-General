import { NextResponse } from "next/server";
import { limpiarCookieAdmin } from "@/src/server/auth";

export const runtime = "nodejs";

export async function POST(): Promise<NextResponse> {
  await limpiarCookieAdmin();
  return NextResponse.json({ exito: true, autenticado: false });
}
