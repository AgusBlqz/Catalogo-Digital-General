// Utilidades de formateo para el catálogo web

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

// Genera el mensaje de WhatsApp para el pedido consolidado del carrito
export function armarMensajePedidoWhatsApp(
  items: ItemCarrito[],
  total: number,
  datos?: DatosPedido
): string {
  const lineas: string[] = [];

  lineas.push(`🛒 *¡Hola ${siteConfig.nombreTienda}! Quiero hacer un pedido:*`);
  lineas.push("");

  items.forEach((item, index) => {
    const subtotal = item.producto.precio * item.cantidad;
    lineas.push(
      `${index + 1}. *${item.producto.nombre}* (${item.producto.categoria})`
    );
    lineas.push(
      `   Cantidad: ${item.cantidad} x ${formatearMoneda(item.producto.precio)} = ${formatearMoneda(subtotal)}`
    );
  });

  lineas.push("");
  lineas.push(`💰 *Total a abonar: ${formatearMoneda(total)}*`);

  if (datos?.nombreCliente?.trim()) {
    lineas.push(`👤 *Cliente:* ${datos.nombreCliente.trim()}`);
  }

  if (datos?.direccionEntrega?.trim()) {
    lineas.push(`📍 *Dirección de entrega:* ${datos.direccionEntrega.trim()}`);
  }

  if (datos?.metodoPago?.trim()) {
    lineas.push(`💳 *Preferencia de pago:* ${datos.metodoPago.trim()}`);
  }

  if (datos?.observaciones?.trim()) {
    lineas.push(`📝 *Notas:* ${datos.observaciones.trim()}`);
  }

  lineas.push("");
  lineas.push("¿Tienen disponibilidad y me confirman los pasos para coordinar la entrega?");

  return lineas.join("\n");
}

// Genera un mensaje de consulta rápida para un producto individual
export function armarMensajeConsultaProducto(nombre: string, precio: number): string {
  return `¡Hola ${siteConfig.nombreTienda}! Me interesa consultar por el producto "${nombre}" (${formatearMoneda(precio)}). ¿Tienen stock disponible?`;
}
