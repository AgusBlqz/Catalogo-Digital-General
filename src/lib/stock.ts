// Reglas de stock compartidas por catálogo, modal y carrito de consulta
import type { Producto } from "@/src/types/producto";

// Tope de unidades por producto cuando la planilla no informa stock
export const MAXIMO_SIN_CONTROL_STOCK = 99;

export function controlaStock(producto: Producto): boolean {
  return producto.stockControlado !== false;
}

export function estaAgotado(producto: Producto): boolean {
  return controlaStock(producto) && producto.stock <= 0;
}

// Máximo de unidades que se pueden agregar a la consulta
export function maximoUnidades(producto: Producto): number {
  return controlaStock(producto) ? Math.max(0, producto.stock) : MAXIMO_SIN_CONTROL_STOCK;
}
