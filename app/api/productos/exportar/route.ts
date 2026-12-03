import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";
import { manejarErrorApi, respuestaNoAutorizado } from "@/src/server/api-errors";
import { generarCsvProductos } from "@/src/lib/planillas";
import { generarXlsxProductos } from "@/src/server/planillas-xlsx";
import { obtenerRepositorio } from "@/src/server/repositories";
import { ValidacionError } from "@/src/server/repositories/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const autenticado = await estaAutenticadoAdmin();
    if (!autenticado) {
      return respuestaNoAutorizado();
    }

    const formato = (
      request.nextUrl.searchParams.get("formato") || "csv"
    )
      .trim()
      .toLowerCase();

    if (formato !== "csv" && formato !== "xlsx") {
      throw new ValidacionError("Formato inválido. Usá 'csv' o 'xlsx'.");
    }

    const repo = obtenerRepositorio();
    const productos = await repo.obtenerProductos({ soloDisponibles: false });

    if (formato === "xlsx") {
      const buffer = await generarXlsxProductos(productos);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="inventario-catalogo.xlsx"',
          "Cache-Control": "no-store",
        },
      });
    }

    const csv = generarCsvProductos(productos);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="inventario-catalogo.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return manejarErrorApi(error, "Error al exportar el inventario.");
  }
}
