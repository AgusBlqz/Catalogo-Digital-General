'use client';

// Modal de visualización detallada del producto con selector de cantidad validado
import React, { useEffect, useState } from 'react';
import {
  X,
  ShoppingBag,
  MessageCircle,
  Plus,
  Minus,
  Check,
  AlertCircle,
} from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { formatearMoneda, armarMensajeConsultaProducto } from '@/src/lib/formato';
import {
  generarEnlaceWhatsApp,
  tieneWhatsAppConfigurado,
} from '@/src/config/site';
import { useCart } from '@/src/context/CartContext';
import ImagenProducto from '@/src/components/ui/ImagenProducto';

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
  const [errorAgregar, setErrorAgregar] = useState<string>('');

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
  const stockRestante = Math.max(0, producto.stock - cantidadEnCarrito);
  const noDisponible = !producto.disponible;
  const agotadoEnInventario = producto.stock <= 0;
  const maximoEnCarrito =
    !noDisponible && !agotadoEnInventario && stockRestante <= 0;
  const bloqueadoCompra = noDisponible || agotadoEnInventario || maximoEnCarrito;
  const cantidadEfectiva = Math.max(1, Math.min(cantidad, Math.max(1, stockRestante)));

  const whatsappOk = tieneWhatsAppConfigurado();
  const enlaceWa = whatsappOk
    ? generarEnlaceWhatsApp(
        armarMensajeConsultaProducto(producto.nombre, producto.precio)
      )
    : '';

  const handleAgregar = (): void => {
    if (bloqueadoCompra || cantidadEfectiva <= 0) return;
    setErrorAgregar('');
    const res = agregarProducto(producto, cantidadEfectiva);
    if (res.exito) {
      setAgregado(true);
      setTimeout(() => {
        setAgregado(false);
        alCerrar();
      }, 900);
    } else if (res.mensaje) {
      setErrorAgregar(res.mensaje);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={alCerrar}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={producto.nombre}
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200"
      >
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar detalle"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/90 backdrop-blur-xs text-slate-700 hover:bg-white hover:text-slate-950 transition-colors shadow-xs cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Imagen del producto */}
          <div className="relative aspect-square md:aspect-auto md:h-full bg-slate-100 min-h-[280px]">
            <ImagenProducto
              src={producto.imagenUrl}
              alt={producto.nombre}
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
              priority
            />
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-slate-900/85 backdrop-blur-xs px-3 py-1 text-xs font-medium text-white">
                {producto.categoria}
              </span>
              {producto.subcategoria && (
                <span className="rounded-full bg-white/90 backdrop-blur-xs px-2.5 py-1 text-xs font-medium text-slate-800">
                  {producto.subcategoria}
                </span>
              )}
            </div>
          </div>

          {/* Ficha y controles */}
          <div className="p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div>
              {producto.marca && (
                <p className="text-xs font-semibold text-slate-500">
                  {producto.marca}
                </p>
              )}

              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 mt-1">
                {producto.nombre}
              </h2>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-2xl font-extrabold text-slate-950 tabular-nums">
                  {formatearMoneda(producto.precio)}
                </span>

                <div>
                  {noDisponible ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">
                      <AlertCircle className="w-3.5 h-3.5" /> No disponible
                    </span>
                  ) : agotadoEnInventario ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                      <AlertCircle className="w-3.5 h-3.5" /> Sin stock
                    </span>
                  ) : maximoEnCarrito ? (
                    <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      Ya tenés todo el stock en tu pedido
                    </span>
                  ) : stockRestante <= 3 ? (
                    <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 tabular-nums">
                      ¡Quedan {stockRestante} disponibles!
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200 tabular-nums">
                      Stock: {producto.stock} u.
                    </span>
                  )}
                </div>
              </div>

              {cantidadEnCarrito > 0 && !agotadoEnInventario && !noDisponible && (
                <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                  En tu pedido: {cantidadEnCarrito} u. · Podés agregar hasta {stockRestante} más.
                </p>
              )}

              <div className="mt-4 pt-4 border-t border-slate-100">
                <h4 className="text-xs font-semibold text-slate-500 mb-1">
                  Descripción
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {producto.descripcionLarga ||
                    producto.descripcionCorta ||
                    'Sin descripción adicional.'}
                </p>
              </div>

              {producto.sku && (
                <p className="text-[11px] text-slate-500 mt-3">
                  SKU: <span className="font-mono text-slate-700">{producto.sku}</span>
                </p>
              )}
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100">
              {!bloqueadoCompra && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Cantidad:</span>
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      disabled={cantidadEfectiva <= 1}
                      onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                      aria-label="Restar una unidad"
                      className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-white rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold text-slate-900 tabular-nums">
                      {cantidadEfectiva}
                    </span>
                    <button
                      type="button"
                      disabled={cantidadEfectiva >= stockRestante}
                      onClick={() =>
                        setCantidad((c) => Math.min(stockRestante, c + 1))
                      }
                      aria-label="Sumar una unidad"
                      className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-white rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {errorAgregar && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {errorAgregar}
                </p>
              )}

              <button
                type="button"
                disabled={bloqueadoCompra}
                onClick={handleAgregar}
                className={`w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                  bloqueadoCompra
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    : agregado
                    ? 'bg-teal-700 text-white cursor-pointer'
                    : 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs active:scale-98 cursor-pointer'
                }`}
              >
                {agregado ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Agregado al pedido</span>
                  </>
                ) : maximoEnCarrito ? (
                  <span>Ya tenés el máximo disponible en tu pedido</span>
                ) : agotadoEnInventario || noDisponible ? (
                  <span>No disponible para agregar</span>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span className="tabular-nums">
                      Agregar al pedido ({formatearMoneda(producto.precio * cantidadEfectiva)})
                    </span>
                  </>
                )}
              </button>

              {whatsappOk ? (
                <a
                  href={enlaceWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl font-medium text-xs text-teal-800 bg-teal-50 hover:bg-teal-100 transition-colors flex items-center justify-center gap-2 text-center"
                >
                  <MessageCircle className="w-4 h-4" />
                  Consultar por este producto en WhatsApp
                </a>
              ) : (
                <p className="w-full py-2.5 px-3 rounded-xl text-xs text-amber-800 bg-amber-50 border border-amber-200 text-center">
                  Falta configurar el número de WhatsApp del comercio para consultas directas.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
