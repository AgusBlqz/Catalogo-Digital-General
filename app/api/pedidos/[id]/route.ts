import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";
import { manejarErrorApi, respuestaNoAutorizado } from "@/src/server/api-errors";
import { obtenerRepositorio } from "@/src/server/repositories";
import { ValidacionError } from "@/src/server/repositories/types";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const autenticado = await estaAutenticadoAdmin();
    if (!autenticado) {
      return respuestaNoAutorizado();
    }

    const { id } = await context.params;
    const cuerpo = (await request.json().catch(() => null)) as {
      accion?: unknown;
    } | null;

    const accion = typeof cuerpo?.accion === "string" ? cuerpo.accion.trim() : "";
    if (accion !== "confirmar" && accion !== "cancelar") {
      throw new ValidacionError(
        "Acción inválida. Debe ser 'confirmar' o 'cancelar'."
      );
    }

    const repo = obtenerRepositorio();
    const pedido =
      accion === "confirmar"
        ? await repo.confirmarPedido(id)
        : await repo.cancelarPedido(id);

    return NextResponse.json({
      exito: true,
      mensaje:
        accion === "confirmar"
          ? `Pedido ${pedido.id} confirmado y stock descontado.`
          : `Pedido ${pedido.id} cancelado.`,
      pedido,
    });
  } catch (error) {
    return manejarErrorApi(error, "Error al actualizar el estado del pedido.");
  }
}
