// Reglas puras compartidas para control opcional de stock (RF-21)

import type { Producto } from "@/src/types/producto";

export const MAXIMO_SIN_CONTROL_STOCK = 99;

/**
 * Indica si el producto lleva control estricto de inventario.
 * Cuando es `undefined`, el comportamiento por defecto es controlado (`true`).
 */
export function controlaStock(producto: Pick<Producto, "stockControlado">): boolean {
  return producto.stockControlado !== false;
}

/**
 * Un producto solo está agotado si tiene control estricto de stock y su stock es <= 0.
 * Los productos a pedido (`stockControlado === false`) nunca figuran agotados.
 */
export function estaAgotado(
  producto: Pick<Producto, "stockControlado" | "stock">
): boolean {
  return controlaStock(producto) && producto.stock <= 0;
}

/**
 * Devuelve el tope máximo de unidades permitidas por pedido para un producto.
 */
export function maximoUnidades(
  producto: Pick<Producto, "stockControlado" | "stock">
): number {
  return controlaStock(producto)
    ? Math.max(0, producto.stock)
    : MAXIMO_SIN_CONTROL_STOCK;
}
