import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/src/server/auth";
import { manejarErrorApi, respuestaNoAutorizado } from "@/src/server/api-errors";
import { obtenerRepositorio } from "@/src/server/repositories";
import { ValidacionError } from "@/src/server/repositories/types";
import type { Producto } from "@/src/types/producto";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const incluirInactivos =
      request.nextUrl.searchParams.get("incluirInactivos") === "1";

    if (incluirInactivos) {
      const autenticado = await estaAutenticadoAdmin();
      if (!autenticado) {
        return respuestaNoAutorizado();
      }
    }

    const repo = obtenerRepositorio();
    const productos = await repo.obtenerProductos({
      soloDisponibles: !incluirInactivos,
    });

    return NextResponse.json(
      { exito: true, productos },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return manejarErrorApi(error, "Error al obtener productos.");
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const autenticado = await estaAutenticadoAdmin();
    if (!autenticado) {
      return respuestaNoAutorizado();
    }

    const cuerpo = (await request.json().catch(() => null)) as {
      accion?: unknown;
      producto?: Partial<Producto>;
    } | null;

    if (!cuerpo || typeof cuerpo !== "object") {
      throw new ValidacionError("Cuerpo de petición inválido.");
    }

    const accion = typeof cuerpo.accion === "string" ? cuerpo.accion : "crear";
    const datosProducto: Partial<Producto> =
      cuerpo.producto && typeof cuerpo.producto === "object"
        ? cuerpo.producto
        : (cuerpo as Partial<Producto>);

    const repo = obtenerRepositorio();

    if (accion === "crear") {
      const stockControlado =
        datosProducto.stockControlado !== undefined
          ? Boolean(datosProducto.stockControlado)
          : true;
      const precioVal =
        datosProducto.precio === undefined || datosProducto.precio === null
          ? 0
          : Number(datosProducto.precio);
      const stockVal =
        datosProducto.stock === undefined || datosProducto.stock === null
          ? stockControlado
            ? Number.NaN
            : 0
          : Number(datosProducto.stock);

      const creado = await repo.crearProducto({
        id: datosProducto.id,
        nombre: datosProducto.nombre ?? "",
        categoria: datosProducto.categoria ?? "",
        subcategoria: datosProducto.subcategoria,
        marca: datosProducto.marca,
        precio: precioVal,
        stock: stockVal,
        stockControlado,
        disponible:
          datosProducto.disponible !== undefined
            ? Boolean(datosProducto.disponible)
            : true,
        destacado: Boolean(datosProducto.destacado),
        descripcionCorta: datosProducto.descripcionCorta ?? "",
        descripcionLarga: datosProducto.descripcionLarga,
        imagenUrl: datosProducto.imagenUrl ?? "",
        sku: datosProducto.sku,
      });

      return NextResponse.json(
        {
          exito: true,
          mensaje: "Producto creado exitosamente.",
          producto: creado,
        },
        { status: 201 }
      );
    }

    if (accion === "modificar") {
      const id = typeof datosProducto.id === "string" ? datosProducto.id : "";
      if (!id.trim()) {
        throw new ValidacionError("El ID del producto es obligatorio.");
      }
      const modificado = await repo.modificarProducto({
        ...datosProducto,
        id,
      });
      return NextResponse.json({
        exito: true,
        mensaje: "Producto modificado correctamente.",
        producto: modificado,
      });
    }

    if (accion === "eliminar") {
      const id = typeof datosProducto.id === "string" ? datosProducto.id : "";
      if (!id.trim()) {
        throw new ValidacionError("El ID del producto es obligatorio.");
      }
      await repo.eliminarProducto(id);
      return NextResponse.json({
        exito: true,
        mensaje: "Producto eliminado correctamente.",
      });
    }

    if (accion === "actualizar_stock") {
      const id = typeof datosProducto.id === "string" ? datosProducto.id : "";
      const stock = Number(datosProducto.stock);
      if (!id.trim()) {
        throw new ValidacionError("El ID del producto es obligatorio.");
      }
      const actualizado = await repo.actualizarStockProducto(id, stock);
      return NextResponse.json({
        exito: true,
        mensaje: "Stock actualizado.",
        producto: actualizado,
      });
    }

    throw new ValidacionError(`Acción '${accion}' no reconocida.`);
  } catch (error) {
    return manejarErrorApi(error, "Error al procesar la operación del producto.");
  }
}
