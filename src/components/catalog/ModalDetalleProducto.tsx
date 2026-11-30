'use client';

// Modal de visualización detallada del producto con selector de cantidad
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { X, ShoppingBag, MessageCircle, Plus, Minus, Check, AlertCircle } from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { formatearMoneda, formatearPrecioReferencia, tienePrecio, armarMensajeConsultaProducto } from '@/src/lib/formato';
import { estaAgotado, maximoUnidades, controlaStock } from '@/src/lib/stock';
import { generarEnlaceWhatsApp } from '@/src/config/site';
import { useCart } from '@/src/context/CartContext';

interface ModalDetalleProductoProps {
  producto: Producto | null;
  alCerrar: () => void;
}

export default function ModalDetalleProducto({
  producto,
  alCerrar,
}: ModalDetalleProductoProps): React.JSX.Element | null {
  const { agregarProducto, items } = useCart();
  const [cantidad, setCantidad] = useState<number>(1);
  const [agregado, setAgregado] = useState<boolean>(false);
  const [errorImagen, setErrorImagen] = useState<boolean>(false);
  // El estado se reinicia al cambiar de producto porque el padre usa key={producto.id}

  // Cierra con la tecla Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') alCerrar();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [alCerrar]);

  if (!producto) return null;

  const itemEnCarrito = items.find((i) => i.producto.id === producto.id);
  const cantidadEnCarrito = itemEnCarrito ? itemEnCarrito.cantidad : 0;
  const stockRestante = Math.max(0, maximoUnidades(producto) - cantidadEnCarrito);
  const sinStock = stockRestante <= 0;
  const agotado = estaAgotado(producto);
  const conPrecio = tienePrecio(producto.precio);

  const handleAgregar = (): void => {
    if (sinStock || cantidad <= 0) return;
    const res = agregarProducto(producto, cantidad);
    if (res.exito) {
      setAgregado(true);
      setTimeout(() => {
        setAgregado(false);
        alCerrar();
      }, 900);
    }
  };

  const enlaceWa = generarEnlaceWhatsApp(
    armarMensajeConsultaProducto(producto.nombre, producto.precio, producto.sku)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={alCerrar}
        aria-hidden="true"
      />

      {/* Contenedor del Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={producto.nombre}
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Botón Cerrar */}
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar detalle"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/80 backdrop-blur-xs text-slate-700 hover:bg-white hover:text-slate-950 transition-colors shadow-xs"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Imagen de Producto */}
          <div className="relative aspect-square md:aspect-auto md:h-full bg-slate-50 min-h-[280px]">
            <Image
              src={errorImagen || !producto.imagenUrl ? '/placeholder-producto.svg' : producto.imagenUrl}
              alt={producto.nombre}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
              priority
              onError={() => setErrorImagen(true)}
            />
            <span className="absolute bottom-3 left-3 rounded-full bg-slate-900/80 backdrop-blur-xs px-3 py-1 text-xs font-medium text-white uppercase tracking-wider">
              {producto.categoria}
            </span>
          </div>

          {/* Información y Acciones */}
          <div className="p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div>
              {producto.marca && (
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {producto.marca}
                </p>
              )}

              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {producto.nombre}
              </h2>

              {/* Precio y Stock */}
              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 block leading-none mb-1">Precio de referencia</span>
                  <span className={`text-2xl font-extrabold ${conPrecio ? 'text-slate-950' : 'text-amber-700'}`}>
                    {formatearPrecioReferencia(producto.precio)}
                  </span>
                </div>

                <div>
                  {agotado ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
                      <AlertCircle className="w-3.5 h-3.5" /> Sin stock
                    </span>
                  ) : !controlaStock(producto) ? (
                    <span className="text-xs font-medium text-slate-600 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200">
                      Consultar disponibilidad
                    </span>
                  ) : stockRestante <= 3 ? (
                    <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      ¡Quedan {stockRestante} disponibles!
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                      Stock: {producto.stock} u.
                    </span>
                  )}
                </div>
              </div>

              {/* Descripción */}
              <div className="mt-4 pt-4 border-t border-slate-100">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Descripción
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {producto.descripcionLarga || producto.descripcionCorta}
                </p>
              </div>

              {producto.sku && (
                <p className="text-[11px] text-slate-400 mt-3">
                  Código / SKU: <span className="font-mono text-slate-600">{producto.sku}</span>
                </p>
              )}
            </div>

            {/* Controles de Compra */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              {/* Selector de cantidad */}
              {!sinStock && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Cantidad:</span>
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      disabled={cantidad <= 1}
                      onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                      aria-label="Restar una unidad"
                      className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-white rounded-lg transition-colors disabled:opacity-30"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold text-slate-900">
                      {cantidad}
                    </span>
                    <button
                      type="button"
                      disabled={cantidad >= stockRestante}
                      onClick={() => setCantidad((c) => Math.min(stockRestante, c + 1))}
                      aria-label="Sumar una unidad"
                      className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-white rounded-lg transition-colors disabled:opacity-30"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Botón Agregar al Carrito */}
              <button
                type="button"
                disabled={sinStock}
                onClick={handleAgregar}
                className={`w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  sinStock
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    : agregado
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs active:scale-98'
                }`}
              >
                {agregado ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>¡Agregado a tu consulta!</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      Agregar a la consulta
                      {conPrecio ? ` (${formatearMoneda(producto.precio * cantidad)})` : ''}
                    </span>
                  </>
                )}
              </button>

              {/* Botón Consultar por WhatsApp directo */}
              <a
                href={enlaceWa}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl font-medium text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors flex items-center justify-center gap-2 text-center"
              >
                <MessageCircle className="w-4 h-4" />
                Consultar solo por este producto en WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
