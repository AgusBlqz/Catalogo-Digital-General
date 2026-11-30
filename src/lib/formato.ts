// Utilidades de formateo y armado de mensajes para el catálogo web

import { siteConfig } from "@/src/config/site";
import type { ItemCarrito, DatosPedido } from "@/src/types/producto";

// Formatea un importe numérico en formato de moneda local (ARS por defecto)
export function formatearMoneda(monto: number): string {
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: siteConfig.monedaCodigo || "ARS",
      maximumFractionDigits: 0,
    }).format(monto);
  } catch {
    return `${siteConfig.monedaSimbolo} ${monto.toLocaleString("es-AR")}`;
  }
}

// Precio de referencia: si no hay precio cargado (0 o vacío) se muestra "A consultar"
export function formatearPrecioReferencia(monto: number): string {
  return monto > 0 ? formatearMoneda(monto) : "A consultar";
}

export function tienePrecio(monto: number): boolean {
  return Number.isFinite(monto) && monto > 0;
}

// Mensaje de WhatsApp para consultar disponibilidad y precio vigente del carrito
export function armarMensajeConsultaWhatsApp(
  items: ItemCarrito[],
  totalReferencia: number,
  datos?: DatosPedido
): string {
  const lineas: string[] = [];

  const saludo = datos?.nombreCliente?.trim() ? `¡Hola! Soy ${datos.nombreCliente.trim()}.` : "¡Hola!";
  lineas.push(saludo);
  lineas.push("Quisiera consultar *disponibilidad y precio vigente* de los siguientes productos:");
  lineas.push("");

  items.forEach((item, index) => {
    const { producto, cantidad } = item;
    const codigo = producto.sku ? ` [${producto.sku}]` : "";
    lineas.push(`${index + 1}. *${producto.nombre}*${codigo}`);
    lineas.push(`   • Cantidad: ${cantidad}`);
    lineas.push(`   • Precio de referencia: ${formatearPrecioReferencia(producto.precio)}`);
  });

  const hayItemsSinPrecio = items.some((i) => !tienePrecio(i.producto.precio));

  if (totalReferencia > 0) {
    lineas.push("");
    lineas.push(
      `*Total estimado de referencia:* ${formatearMoneda(totalReferencia)}${hayItemsSinPrecio ? " (sin incluir productos a consultar)" : ""}`
    );
  }

  if (datos?.observaciones?.trim()) {
    lineas.push("");
    lineas.push(`*Comentario:* ${datos.observaciones.trim()}`);
  }

  lineas.push("");
  lineas.push("¿Me podrían confirmar si están disponibles y el precio vigente? ¡Gracias!");

  return lineas.join("\n");
}

// Alias por compatibilidad con código existente
export const armarMensajePedidoWhatsApp = armarMensajeConsultaWhatsApp;

// Mensaje de consulta rápida para un producto individual
export function armarMensajeConsultaProducto(nombre: string, precio: number, sku?: string): string {
  const codigo = sku ? ` [${sku}]` : "";
  const ref = tienePrecio(precio) ? ` (precio de referencia ${formatearMoneda(precio)})` : "";
  return `¡Hola! Quisiera consultar disponibilidad y precio vigente del producto "${nombre}"${codigo}${ref}. ¡Gracias!`;
}
