// API Route Handler para el CRUD de productos y sincronización con Google Sheets
import { NextResponse } from 'next/server';
import { obtenerProductos } from '@/src/services/productos';
import { siteConfig } from '@/src/config/site';
import type { Producto } from '@/src/types/producto';

// Memoria volátil para desarrollo local si no hay Apps Script configurado
let productosMemoria: Producto[] | null = null;

export async function GET(): Promise<NextResponse> {
  try {
    if (!productosMemoria) {
      productosMemoria = await obtenerProductos();
    }
    return NextResponse.json({
      exito: true,
      productos: productosMemoria,
    });
  } catch (error) {
    return NextResponse.json(
      { exito: false, mensaje: 'Error al obtener productos', error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const cuerpo = await request.json();
    const accion = cuerpo.accion || 'crear'; // 'crear', 'modificar', 'eliminar', 'actualizar_stock'
    const datosProducto: Partial<Producto> = cuerpo.producto || cuerpo;

    if (!productosMemoria) {
      productosMemoria = await obtenerProductos();
    }

    // Si hay un webhook de Google Apps Script configurado, le enviamos la petición
    if (siteConfig.urlWebhookAppsScript) {
      try {
        await fetch(siteConfig.urlWebhookAppsScript, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accion, producto: datosProducto }),
        });
      } catch (err) {
        console.warn('Fallo al sincronizar con Webhook Apps Script:', err);
      }
    }

    if (accion === 'crear') {
      const nuevoProducto: Producto = {
        id: datosProducto.id || `prod-${Date.now()}`,
        nombre: datosProducto.nombre || 'Sin nombre',
        categoria: datosProducto.categoria || 'General',
        subcategoria: datosProducto.subcategoria,
        marca: datosProducto.marca,
        precio: Number(datosProducto.precio) || 0,
        stock: Math.max(0, Number(datosProducto.stock) || 0),
        disponible: datosProducto.disponible ?? true,
        destacado: datosProducto.destacado ?? false,
        descripcionCorta: datosProducto.descripcionCorta || '',
        descripcionLarga: datosProducto.descripcionLarga || datosProducto.descripcionCorta || '',
        imagenUrl: datosProducto.imagenUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
        sku: datosProducto.sku,
      };

      productosMemoria = [nuevoProducto, ...productosMemoria];
      return NextResponse.json({ exito: true, mensaje: 'Producto creado exitosamente', producto: nuevoProducto });
    }

    if (accion === 'modificar') {
      const id = datosProducto.id;
      if (!id) {
        return NextResponse.json({ exito: false, mensaje: 'ID de producto requerido' }, { status: 400 });
      }

      let modificado = false;
      productosMemoria = productosMemoria.map((p) => {
        if (p.id === id) {
          modificado = true;
          return {
            ...p,
            ...datosProducto,
            precio: datosProducto.precio !== undefined ? Number(datosProducto.precio) : p.precio,
            stock: datosProducto.stock !== undefined ? Math.max(0, Number(datosProducto.stock)) : p.stock,
          };
        }
        return p;
      });

      if (!modificado) {
        return NextResponse.json({ exito: false, mensaje: 'Producto no encontrado' }, { status: 404 });
      }

      return NextResponse.json({ exito: true, mensaje: 'Producto modificado correctamente' });
    }

    if (accion === 'eliminar') {
      const id = datosProducto.id;
      productosMemoria = productosMemoria.filter((p) => p.id !== id);
      return NextResponse.json({ exito: true, mensaje: 'Producto eliminado correctamente' });
    }

    if (accion === 'actualizar_stock') {
      const { id, stock } = datosProducto;
      productosMemoria = productosMemoria.map((p) =>
        p.id === id ? { ...p, stock: Math.max(0, Number(stock)) } : p
      );
      return NextResponse.json({ exito: true, mensaje: 'Stock actualizado' });
    }

    return NextResponse.json({ exito: false, mensaje: 'Acción no reconocida' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { exito: false, mensaje: 'Error al procesar producto', error: String(error) },
      { status: 500 }
    );
  }
}
