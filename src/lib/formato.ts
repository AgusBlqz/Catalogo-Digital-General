// Utilidades de formateo para el catálogo web y mensajes de WhatsApp

import { siteConfig } from "@/src/config/site";
import type {
  DatosPedido,
  ItemCarrito,
  ItemPedido,
  Pedido,
} from "@/src/types/producto";

/**
 * Formatea un importe numérico en formato de moneda local (ARS por defecto).
 * Si el monto no es finito o es <= 0, devuelve "A consultar" (RF-21).
 */
export function formatearMoneda(monto: number): string {
  if (!Number.isFinite(monto) || monto <= 0) {
    return "A consultar";
  }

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
  const nombreCliente = datos?.nombreCliente?.trim();

  lineas.push(
    nombreCliente
      ? `¡Hola! Soy ${nombreCliente}, me interesaron estos productos:`
      : "¡Hola! Me interesaron estos productos:"
  );

  if (codigoPedido) {
    lineas.push(`Código de pedido: ${codigoPedido}`);
  }
  lineas.push("");

  lineasItems.forEach((item, index) => {
    const sufijoSku = item.sku ? ` [SKU: ${item.sku}]` : "";
    lineas.push(`${index + 1}. *${item.nombre}*${sufijoSku}`);

    if (item.precioUnitario > 0) {
      lineas.push(
        `   Cantidad: ${item.cantidad} x ${formatearMoneda(item.precioUnitario)} = ${formatearMoneda(item.subtotal)}`
      );
    } else {
      lineas.push(`   Cantidad: ${item.cantidad} · Precio: A consultar`);
    }
  });

  const hayItemsAConsultar = lineasItems.some((item) => item.precioUnitario <= 0);
  const hayItemsConPrecio = lineasItems.some((item) => item.precioUnitario > 0);
  const totalCalculado =
    total > 0
      ? total
      : lineasItems.reduce(
          (acc, item) =>
            acc + (item.precioUnitario > 0 ? item.subtotal : 0),
          0
        );

  lineas.push("");
  if (!hayItemsAConsultar) {
    lineas.push(`Total (ítems con precio): *${formatearMoneda(totalCalculado)}*`);
  } else if (hayItemsConPrecio) {
    lineas.push(
      `Total parcial (ítems con precio): *${formatearMoneda(totalCalculado)}* (+ ítems con precio a consultar)`
    );
  } else {
    lineas.push("Total: *A consultar* (todos los ítems requieren cotización)");
  }

  if (datos?.direccionEntrega?.trim()) {
    lineas.push(`Entrega / Dirección: ${datos.direccionEntrega.trim()}`);
  }

  if (datos?.observaciones?.trim()) {
    lineas.push(`Notas: ${datos.observaciones.trim()}`);
  }

  lineas.push("");
  lineas.push(
    "Quedo a la espera de la confirmación y coordinación de entrega. ¡Muchas gracias!"
  );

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
      const precioUnitario = Number.isFinite(item.producto.precio)
        ? Math.max(0, item.producto.precio)
        : 0;
      return {
        nombre: item.producto.nombre,
        sku: item.producto.sku,
        precioUnitario,
        cantidad: item.cantidad,
        subtotal: precioUnitario * item.cantidad,
      };
    }
    const precioUnitario = Number.isFinite(item.precioUnitario)
      ? Math.max(0, item.precioUnitario)
      : 0;
    return {
      nombre: item.nombre,
      sku: item.sku,
      precioUnitario,
      cantidad: item.cantidad,
      subtotal: precioUnitario > 0 ? item.subtotal : 0,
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
export function armarMensajeConsultaProducto(
  nombre: string,
  precio: number
): string {
  if (!Number.isFinite(precio) || precio <= 0) {
    return `¡Hola ${siteConfig.nombreTienda}! Me interesa consultar precio y disponibilidad de "${nombre}".`;
  }
  return `¡Hola ${siteConfig.nombreTienda}! Me interesa consultar por "${nombre}" (${formatearMoneda(precio)}). ¿Tienen disponibilidad?`;
}
