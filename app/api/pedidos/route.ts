import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";
import { manejarErrorApi, respuestaNoAutorizado } from "@/src/server/api-errors";
import { obtenerRepositorio } from "@/src/server/repositories";
import { ValidacionError } from "@/src/server/repositories/types";
import type { EstadoPedido } from "@/src/types/producto";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const autenticado = await estaAutenticadoAdmin();
    if (!autenticado) {
      return respuestaNoAutorizado();
    }

    const estadoParam = request.nextUrl.searchParams.get("estado")?.trim();
    const q = request.nextUrl.searchParams.get("q")?.trim() || undefined;

    let estado: EstadoPedido | undefined;
    if (estadoParam && estadoParam !== "Todos") {
      if (
        estadoParam !== "Pendiente" &&
        estadoParam !== "Confirmado" &&
        estadoParam !== "Cancelado"
      ) {
        throw new ValidacionError(`Estado de pedido inválido: '${estadoParam}'.`);
      }
      estado = estadoParam;
    }

    const repo = obtenerRepositorio();
    const pedidos = await repo.obtenerPedidos({ estado, q });

    return NextResponse.json(
      { exito: true, pedidos },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return manejarErrorApi(error, "Error al obtener pedidos.");
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const cuerpo = (await request.json().catch(() => null)) as {
      items?: Array<{
        productoId?: unknown;
        producto?: { id?: unknown };
        cantidad?: unknown;
      }>;
      cliente?: {
        nombre?: unknown;
        direccion?: unknown;
        observaciones?: unknown;
      };
    } | null;

    if (!cuerpo || typeof cuerpo !== "object") {
      throw new ValidacionError("Datos del pedido inválidos.");
    }

    const itemsNormalizados = Array.isArray(cuerpo.items)
      ? cuerpo.items.map((item) => ({
          productoId:
            typeof item?.productoId === "string"
              ? item.productoId
              : typeof item?.producto?.id === "string"
              ? item.producto.id
              : "",
          cantidad: Number(item?.cantidad),
        }))
      : [];

    const cliente = {
      nombre:
        typeof cuerpo.cliente?.nombre === "string" ? cuerpo.cliente.nombre : "",
      direccion:
        typeof cuerpo.cliente?.direccion === "string"
          ? cuerpo.cliente.direccion
          : undefined,
      observaciones:
        typeof cuerpo.cliente?.observaciones === "string"
          ? cuerpo.cliente.observaciones
          : undefined,
    };

    const repo = obtenerRepositorio();
    const pedido = await repo.crearPedido({
      items: itemsNormalizados,
      cliente,
    });

    return NextResponse.json(
      {
        exito: true,
        mensaje: "Pedido registrado como Pendiente.",
        pedido,
      },
      { status: 201 }
    );
  } catch (error) {
    return manejarErrorApi(error, "Error al registrar el pedido.");
  }
}
