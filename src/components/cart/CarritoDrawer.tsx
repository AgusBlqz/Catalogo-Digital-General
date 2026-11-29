'use client';

// Drawer lateral interactivo para revisar el pedido y derivar a WhatsApp
import React, { useState } from 'react';
import Image from 'next/image';
import { X, Trash2, ShoppingBag, Plus, Minus, Send, ArrowRight } from 'lucide-react';
import { useCart } from '@/src/context/CartContext';
import { formatearMoneda, armarMensajePedidoWhatsApp } from '@/src/lib/formato';
import { generarEnlaceWhatsApp } from '@/src/config/site';

export default function CarritoDrawer(): React.JSX.Element | null {
  const {
    items,
    abierto,
    cerrarCarrito,
    actualizarCantidad,
    eliminarProducto,
    vaciarCarrito,
    totalUnidades,
    totalPrecio,
  } = useCart();

  const [nombreCliente, setNombreCliente] = useState<string>('');
  const [direccionEntrega, setDireccionEntrega] = useState<string>('');
  const [observaciones, setObservaciones] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);

  if (!abierto) return null;

  const handleConfirmarPedido = async (): Promise<void> => {
    if (items.length === 0) return;

    setEnviando(true);
    try {
      // 1. Armamos el mensaje detallado para WhatsApp
      const mensaje = armarMensajePedidoWhatsApp(items, totalPrecio, {
        nombreCliente,
        direccionEntrega,
        observaciones,
      });

      // 2. Registro opcional en el backend para descontar stock o guardar la orden
      try {
        await fetch('/api/pedidos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items,
            total: totalPrecio,
            cliente: {
              nombre: nombreCliente,
              direccion: direccionEntrega,
              observaciones,
            },
          }),
        });
      } catch (err) {
        console.warn('Registro de pedido en servidor local no bloqueante:', err);
      }

      // 3. Abrimos WhatsApp con el mensaje estructurado
      const urlWa = generarEnlaceWhatsApp(mensaje);
      window.open(urlWa, '_blank');

      // 4. Cerramos el drawer
      cerrarCarrito();
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Fondo oscuro traslúcido */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300"
        onClick={cerrarCarrito}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Carrito de compras"
          className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between"
        >
          {/* Cabecera del Carrito */}
          <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-slate-900 text-white">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-emerald-400" />
              <h2 className="text-base sm:text-lg font-semibold tracking-tight">
                Tu Pedido ({totalUnidades} {totalUnidades === 1 ? 'artículo' : 'artículos'})
              </h2>
            </div>
            <button
              type="button"
              onClick={cerrarCarrito}
              aria-label="Cerrar pedido"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cuerpo: Lista de productos o estado vacío */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-500">
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                  <ShoppingBag className="w-8 h-8 text-slate-400" />
                </div>
                <h3 className="text-base font-semibold text-slate-800">Tu carrito está vacío</h3>
                <p className="text-xs sm:text-sm text-slate-500 max-w-xs mt-1">
                  Elegí los productos que más te gusten del catálogo y agregalos aquí para armar tu pedido.
                </p>
                <button
                  type="button"
                  onClick={cerrarCarrito}
                  className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-emerald-600 bg-emerald-50 rounded-lg hover:bg-emerald-100 transition-colors"
                >
                  Explorar catálogo <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-3.5 divide-y divide-slate-100">
                {items.map((item) => {
                  const maxAlcanzado = item.cantidad >= item.producto.stock;
                  return (
                    <div key={item.producto.id} className="pt-3.5 first:pt-0 flex gap-3 sm:gap-4 items-start">
                      {/* Miniatura */}
                      <div className="relative w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-xl overflow-hidden bg-slate-50 border border-slate-100">
                        <Image
                          src={item.producto.imagenUrl}
                          alt={item.producto.nombre}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      </div>

                      {/* Info y Controles */}
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                              {item.producto.categoria}
                            </span>
                            <h4 className="text-xs sm:text-sm font-medium text-slate-900 line-clamp-1">
                              {item.producto.nombre}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() => eliminarProducto(item.producto.id)}
                            aria-label={`Quitar ${item.producto.nombre} del carrito`}
                            className="text-slate-400 hover:text-red-500 p-1 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs font-semibold text-slate-700 mt-0.5">
                          {formatearMoneda(item.producto.precio)}
                        </p>

                        <div className="mt-2 flex items-center justify-between">
                          {/* Controles de cantidad */}
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                            <button
                              type="button"
                              onClick={() => actualizarCantidad(item.producto.id, item.cantidad - 1)}
                              aria-label="Disminuir cantidad"
                              className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-white rounded transition-colors"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-semibold text-slate-800">
                              {item.cantidad}
                            </span>
                            <button
                              type="button"
                              disabled={maxAlcanzado}
                              onClick={() => actualizarCantidad(item.producto.id, item.cantidad + 1)}
                              aria-label="Aumentar cantidad"
                              className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-white rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Subtotal del item */}
                          <span className="text-xs sm:text-sm font-bold text-slate-900">
                            {formatearMoneda(item.producto.precio * item.cantidad)}
                          </span>
                        </div>

                        {maxAlcanzado && (
                          <p className="text-[10px] text-amber-600 mt-1">
                            Límite de stock alcanzado ({item.producto.stock} disponibles)
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pie: Formulario de contacto opcional y Botón de WhatsApp */}
          {items.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/70 space-y-3.5">
              {/* Campos opcionales del cliente */}
              <div className="space-y-2 text-xs">
                <div>
                  <label htmlFor="nombreCliente" className="block text-slate-600 font-medium mb-1">
                    Tu nombre (opcional):
                  </label>
                  <input
                    id="nombreCliente"
                    type="text"
                    value={nombreCliente}
                    onChange={(e) => setNombreCliente(e.target.value)}
                    placeholder="Ej: Agustín"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="direccionEntrega" className="block text-slate-600 font-medium mb-1">
                    Dirección o notas (opcional):
                  </label>
                  <input
                    id="direccionEntrega"
                    type="text"
                    value={direccionEntrega}
                    onChange={(e) => setDireccionEntrega(e.target.value)}
                    placeholder="Ej: Av. Principal 123 o retiro en local"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-800"
                  />
                </div>
              </div>

              {/* Total acumulado */}
              <div className="pt-2 border-t border-slate-200/80 flex items-baseline justify-between">
                <span className="text-xs uppercase tracking-wider font-semibold text-slate-600">
                  Total del Pedido
                </span>
                <span className="text-xl sm:text-2xl font-bold text-slate-950">
                  {formatearMoneda(totalPrecio)}
                </span>
              </div>

              {/* Botón Principal: WhatsApp */}
              <button
                type="button"
                onClick={handleConfirmarPedido}
                disabled={enviando}
                className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {enviando ? 'Preparando pedido...' : 'Confirmar Pedido por WhatsApp'}
              </button>

              <div className="flex justify-between items-center text-[11px] text-slate-500">
                <span>Sin cargos de reserva previos</span>
                <button
                  type="button"
                  onClick={vaciarCarrito}
                  className="text-slate-400 hover:text-red-500 underline transition-colors"
                >
                  Vaciar carrito
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
