import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";
import { manejarErrorApi, respuestaNoAutorizado } from "@/src/server/api-errors";
import { obtenerRepositorio } from "@/src/server/repositories";
import { ValidacionError } from "@/src/server/repositories/types";
import type { ModoImportacion } from "@/src/types/producto";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const autenticado = await estaAutenticadoAdmin();
    if (!autenticado) {
      return respuestaNoAutorizado();
    }

    const cuerpo = (await request.json().catch(() => ({}))) as {
      modo?: unknown;
    } | null;

    const modoStr =
      typeof cuerpo?.modo === "string"
        ? cuerpo.modo.trim().toLowerCase()
        : "reemplazar";
    if (modoStr !== "restock" && modoStr !== "reemplazar") {
      throw new ValidacionError(
        "Modo de sincronización inválido. Debe ser 'restock' o 'reemplazar'."
      );
    }
    const modo: ModoImportacion = modoStr;

    const repo = obtenerRepositorio();
    if (!repo.sincronizarDesdeExcelLocal) {
      throw new ValidacionError(
        "La sincronización desde Excel local (data/catalogo.xlsx) solo está disponible con DATA_PROVIDER=local."
      );
    }

    const resultado = await repo.sincronizarDesdeExcelLocal(modo);

    return NextResponse.json({
      exito: true,
      modo,
      resultado,
    });
  } catch (error) {
    return manejarErrorApi(
      error,
      "Error al sincronizar desde el archivo local data/catalogo.xlsx."
    );
  }
}
