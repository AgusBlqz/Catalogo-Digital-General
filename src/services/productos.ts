// Servicio de servidor del catálogo de productos conectado al repositorio activo

import { obtenerRepositorio } from "@/src/server/repositories";
import { extraerCategorias } from "@/src/lib/validacion";
import type { Producto } from "@/src/types/producto";

export interface OpcionesObtenerProductos {
  soloDisponibles?: boolean;
}

export async function obtenerProductos(
  opciones: OpcionesObtenerProductos = { soloDisponibles: true }
): Promise<Producto[]> {
  const repo = obtenerRepositorio();
  return repo.obtenerProductos({ soloDisponibles: opciones.soloDisponibles });
}

export { extraerCategorias };
