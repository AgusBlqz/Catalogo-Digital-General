import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { leerImagenLocal } from "@/src/server/imagenes";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ nombre: string }> }
): Promise<NextResponse> {
  const { nombre } = await context.params;
  const imagen = await leerImagenLocal(nombre);

  if (!imagen) {
    return NextResponse.json(
      { exito: false, mensaje: "Imagen no encontrada." },
      { status: 404 }
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": imagen.contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };

  if (imagen.contentType === "image/svg+xml") {
    headers["Content-Security-Policy"] =
      "default-src 'none'; style-src 'unsafe-inline'";
  }

  return new NextResponse(new Uint8Array(imagen.buffer), {
    status: 200,
    headers,
  });
}
