import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";
import { manejarErrorApi, respuestaNoAutorizado } from "@/src/server/api-errors";
import { guardarImagenBuffer, MAX_BYTES_IMAGEN } from "@/src/server/imagenes";
import { ValidacionError } from "@/src/server/repositories/types";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const autenticado = await estaAutenticadoAdmin();
    if (!autenticado) {
      return respuestaNoAutorizado();
    }

    const formData = await request.formData();
    const archivo = formData.get("archivo");

    if (!(archivo instanceof File)) {
      throw new ValidacionError("Debés seleccionar un archivo de imagen.");
    }

    if (archivo.size <= 0) {
      throw new ValidacionError("El archivo de imagen seleccionado está vacío.");
    }

    if (archivo.size > MAX_BYTES_IMAGEN) {
      throw new ValidacionError(
        "La imagen supera el tamaño máximo permitido (5 MB)."
      );
    }

    const arrayBuffer = await archivo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeOExtension = archivo.type || archivo.name;

    const imagenUrl = await guardarImagenBuffer(buffer, mimeOExtension);

    return NextResponse.json(
      {
        exito: true,
        imagenUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    return manejarErrorApi(error, "No se pudo subir la imagen.");
  }
}
