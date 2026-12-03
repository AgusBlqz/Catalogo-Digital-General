import { NextResponse } from "next/server";
import {
  configuracionAuthCompleta,
  establecerCookieAdmin,
  verificarPasswordAdmin,
} from "@/src/server/auth";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    if (!configuracionAuthCompleta()) {
      return NextResponse.json(
        {
          exito: false,
          mensaje:
            "Falta configurar ADMIN_PASSWORD o ADMIN_SESSION_SECRET en el servidor.",
        },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      password?: unknown;
      clave?: unknown;
    };
    const ingresada =
      typeof body.password === "string"
        ? body.password
        : typeof body.clave === "string"
        ? body.clave
        : "";

    if (!ingresada) {
      return NextResponse.json(
        { exito: false, mensaje: "Ingresá la clave de administrador." },
        { status: 400 }
      );
    }

    if (!verificarPasswordAdmin(ingresada)) {
      return NextResponse.json(
        { exito: false, mensaje: "Clave de administrador incorrecta." },
        { status: 401 }
      );
    }

    await establecerCookieAdmin();
    return NextResponse.json({ exito: true, autenticado: true });
  } catch (error) {
    console.error("[ADMIN LOGIN ERROR]:", error);
    return NextResponse.json(
      { exito: false, mensaje: "No se pudo iniciar sesión." },
      { status: 500 }
    );
  }
}
