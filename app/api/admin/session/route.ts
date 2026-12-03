import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const autenticado = await estaAutenticadoAdmin();
  return NextResponse.json(
    { exito: true, autenticado },
    { headers: { "Cache-Control": "no-store" } }
  );
}
