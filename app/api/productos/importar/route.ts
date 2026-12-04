import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";
import { manejarErrorApi, respuestaNoAutorizado } from "@/src/server/api-errors";
import { parsearCsv } from "@/src/lib/planillas";
import { leerFilasXlsx } from "@/src/server/planillas-xlsx";
import { obtenerRepositorio } from "@/src/server/repositories";
import { ValidacionError } from "@/src/server/repositories/types";
import type { ModoImportacion, ResultadoImportacion } from "@/src/types/producto";

export const runtime = "nodejs";

const MAX_BYTES_PLANILLA = 15 * 1024 * 1024; // 15 MB (permite .xlsx con imágenes embebidas)

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const autenticado = await estaAutenticadoAdmin();
    if (!autenticado) {
      return respuestaNoAutorizado();
    }

    const formData = await request.formData();
    const archivo = formData.get("archivo");
    const modoRaw = formData.get("modo");

    if (!(archivo instanceof File)) {
      throw new ValidacionError("Debés seleccionar un archivo .csv o .xlsx.");
    }

    if (archivo.size === 0) {
      throw new ValidacionError("El archivo seleccionado está vacío.");
    }

    if (archivo.size > MAX_BYTES_PLANILLA) {
      throw new ValidacionError(
        "El archivo supera el tamaño máximo permitido (15 MB)."
      );
    }

    const modoStr =
      typeof modoRaw === "string" ? modoRaw.trim().toLowerCase() : "restock";
    if (modoStr !== "restock" && modoStr !== "reemplazar") {
      throw new ValidacionError(
        "Modo de importación inválido. Debe ser 'restock' o 'reemplazar'."
      );
    }
    const modo: ModoImportacion = modoStr;

    const nombreArchivo = archivo.name.toLowerCase();
    const repo = obtenerRepositorio();
    let resultado: ResultadoImportacion;

    if (nombreArchivo.endsWith(".csv")) {
      const contenido = await archivo.text();
      const filas = parsearCsv(contenido);
      resultado = await repo.importarFilasProductos(filas, modo);
    } else if (nombreArchivo.endsWith(".xlsx")) {
      const arrayBuffer = await archivo.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const hojas = await leerFilasXlsx(buffer);
      resultado = await repo.importarHojasProductos(hojas, modo);
    } else {
      throw new ValidacionError(
        "Formato de archivo no compatible. Subí un archivo .csv o .xlsx."
      );
    }

    return NextResponse.json({
      exito: true,
      modo,
      resultado,
    });
  } catch (error) {
    return manejarErrorApi(error, "Error al importar la planilla de productos.");
  }
}
