// API Route Handler para recepción de pedidos y descuento de stock
import { NextResponse } from 'next/server';
import { siteConfig } from '@/src/config/site';
import type { ItemCarrito } from '@/src/types/producto';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const { items, total, cliente } = await request.json();

    console.log(`[PEDIDO RECIBIDO] Total: $${total}. Items: ${items?.length}. Cliente:`, cliente);

    // Si hay un webhook de Google Apps Script conectado, le enviamos la orden para descontar stock
    if (siteConfig.urlWebhookAppsScript && Array.isArray(items)) {
      try {
        await fetch(siteConfig.urlWebhookAppsScript, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accion: 'registrar_venta',
            pedidos: items.map((i: ItemCarrito) => ({
              id: i.producto.id,
              cantidad: i.cantidad,
              nombre: i.producto.nombre,
              precio: i.producto.precio,
            })),
            total,
            cliente,
            fecha: new Date().toISOString(),
          }),
        });
      } catch (err) {
        console.warn('No se pudo notificar la venta a Google Sheets Apps Script:', err);
      }
    }

    return NextResponse.json({
      exito: true,
      mensaje: 'Pedido recibido correctamente',
    });
  } catch (error) {
    return NextResponse.json(
      { exito: false, mensaje: 'Error al registrar pedido', error: String(error) },
      { status: 500 }
    );
  }
}
