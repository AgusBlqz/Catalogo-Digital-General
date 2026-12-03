// Utilidades de formateo para el catálogo web y mensajes de WhatsApp

import { siteConfig } from "@/src/config/site";
import type { DatosPedido, ItemCarrito, ItemPedido, Pedido } from "@/src/types/producto";

// Formatea un importe numérico en formato de moneda local (ARS por defecto)
export function formatearMoneda(monto: number): string {
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: siteConfig.monedaCodigo || "ARS",
      maximumFractionDigits: Number.isInteger(monto) ? 0 : 2,
    }).format(monto);
  } catch {
    return `${siteConfig.monedaSimbolo} ${monto.toLocaleString("es-AR")}`;
  }
}

export function formatearFechaHora(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-AR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

type LineaMensaje = {
  nombre: string;
  sku?: string;
  precioUnitario: number;
  cantidad: number;
  subtotal: number;
};

function construirLineasMensajePedido(
  lineasItems: LineaMensaje[],
  total: number,
  datos?: DatosPedido,
  codigoPedido?: string
): string {
  const lineas: string[] = [];

  lineas.push(`🛒 *¡Hola ${siteConfig.nombreTienda}! Quiero confirmar mi pedido:*`);
  if (codigoPedido) {
    lineas.push(`🧾 *Código de pedido:* ${codigoPedido}`);
  }
  lineas.push("");

  lineasItems.forEach((item, index) => {
    const sufijoSku = item.sku ? ` [SKU: ${item.sku}]` : "";
    lineas.push(`${index + 1}. *${item.nombre}*${sufijoSku}`);
    lineas.push(
      `   Cantidad: ${item.cantidad} x ${formatearMoneda(item.precioUnitario)} = ${formatearMoneda(item.subtotal)}`
    );
  });

  lineas.push("");
  lineas.push(`💰 *Total a abonar: ${formatearMoneda(total)}*`);

  if (datos?.nombreCliente?.trim()) {
    lineas.push(`👤 *Cliente:* ${datos.nombreCliente.trim()}`);
  }

  if (datos?.direccionEntrega?.trim()) {
    lineas.push(`📍 *Dirección / Entrega:* ${datos.direccionEntrega.trim()}`);
  }

  if (datos?.observaciones?.trim()) {
    lineas.push(`📝 *Notas:* ${datos.observaciones.trim()}`);
  }

  lineas.push("");
  lineas.push("Quedo a la espera de la confirmación de stock y coordinación de entrega.");

  return lineas.join("\n");
}

// Genera el mensaje de WhatsApp desde items de carrito o ítems de pedido con código opcional
export function armarMensajePedidoWhatsApp(
  items: Array<ItemCarrito | ItemPedido>,
  total: number,
  datos?: DatosPedido,
  codigoPedido?: string
): string {
  const normalizados: LineaMensaje[] = items.map((item) => {
    if ("producto" in item) {
      return {
        nombre: item.producto.nombre,
        sku: item.producto.sku,
        precioUnitario: item.producto.precio,
        cantidad: item.cantidad,
        subtotal: item.producto.precio * item.cantidad,
      };
    }
    return {
      nombre: item.nombre,
      sku: item.sku,
      precioUnitario: item.precioUnitario,
      cantidad: item.cantidad,
      subtotal: item.subtotal,
    };
  });

  return construirLineasMensajePedido(normalizados, total, datos, codigoPedido);
}

export function armarMensajeDesdePedido(pedido: Pedido): string {
  return armarMensajePedidoWhatsApp(
    pedido.items,
    pedido.total,
    {
      nombreCliente: pedido.cliente.nombre,
      direccionEntrega: pedido.cliente.direccion,
      observaciones: pedido.cliente.observaciones,
    },
    pedido.id
  );
}

// Genera un mensaje de consulta rápida para un producto individual
export function armarMensajeConsultaProducto(nombre: string, precio: number): string {
  return `¡Hola ${siteConfig.nombreTienda}! Me interesa consultar por el producto "${nombre}" (${formatearMoneda(precio)}). ¿Tienen stock disponible?`;
}
