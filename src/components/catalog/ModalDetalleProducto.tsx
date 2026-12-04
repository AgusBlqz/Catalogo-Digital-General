'use client';

// Modal de visualización detallada del producto con soporte para "A consultar" y "A pedido"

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
  MAXIMO_SIN_CONTROL_STOCK,
  controlaStock,
  estaAgotado,
  maximoUnidades,
} from '@/src/lib/stock';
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
  const conControl = controlaStock(producto);
  const agotadoEnInventario = estaAgotado(producto);
  const noDisponible = !producto.disponible;
  const maximoPermitido = maximoUnidades(producto);
  const stockRestante = Math.max(0, maximoPermitido - cantidadEnCarrito);
  const maximoEnCarrito =
    !noDisponible && !agotadoEnInventario && stockRestante <= 0;
  const bloqueadoCompra = noDisponible || agotadoEnInventario || maximoEnCarrito;
  const cantidadEfectiva = Math.max(
    1,
    Math.min(cantidad, Math.max(1, stockRestante))
  );
  const esPrecioAConsultar = producto.precio <= 0;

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
        className="fixed inset-0 bg-[#141619]/50 backdrop-blur-xs transition-opacity"
        onClick={alCerrar}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={producto.nombre}
        className="relative w-full max-w-2xl bg-white border border-[#E6E2D8] rounded-3xl shadow-2xl overflow-hidden z-10"
      >
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar detalle"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/95 border border-[#E6E2D8] text-[#141619] hover:bg-[#F8F7F4] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Imagen 4:5 del producto */}
          <div className="relative aspect-[4/5] md:aspect-auto md:min-h-[380px] bg-[#EFECE4]">
            <ImagenProducto
              src={producto.imagenUrl}
              alt={producto.nombre}
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
              priority
            />
          </div>

          {/* Ficha y controles */}
          <div className="p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div>
              <p className="text-xs text-[#5B6168]">
                {producto.categoria}
                {producto.subcategoria ? ` / ${producto.subcategoria}` : ''}
                {producto.marca ? ` · ${producto.marca}` : ''}
              </p>

              <h2 className="font-display text-2xl font-semibold text-[#141619] mt-1.5 leading-snug">
                {producto.nombre}
              </h2>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`font-display text-2xl font-semibold tabular-nums ${
                    esPrecioAConsultar ? 'text-[#16424B]' : 'text-[#141619]'
                  }`}
                >
                  {formatearMoneda(producto.precio)}
                </span>

                <div>
                  {noDisponible ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5B6168] bg-[#EFECE4] px-3 py-1 rounded-full border border-[#E6E2D8]">
                      <AlertCircle className="w-3.5 h-3.5" /> No disponible
                    </span>
                  ) : agotadoEnInventario ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-800 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                      <AlertCircle className="w-3.5 h-3.5" /> Sin stock
                    </span>
                  ) : !conControl ? (
                    maximoEnCarrito ? (
                      <span className="text-xs font-medium text-[#B46927] bg-[#FBF6F0] px-3 py-1 rounded-full border border-[#E6E2D8]">
                        Tope de {MAXIMO_SIN_CONTROL_STOCK} u. en tu pedido
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-[#B46927] bg-[#FBF6F0] px-3 py-1 rounded-full border border-[#E6E2D8]">
                        Disponible a pedido
                      </span>
                    )
                  ) : maximoEnCarrito ? (
                    <span className="text-xs font-medium text-[#B46927] bg-[#FBF6F0] px-3 py-1 rounded-full border border-[#E6E2D8]">
                      Ya tenés todo el stock en tu pedido
                    </span>
                  ) : stockRestante <= 3 ? (
                    <span className="text-xs font-medium text-[#B46927] bg-[#FBF6F0] px-3 py-1 rounded-full border border-[#E6E2D8] tabular-nums">
                      ¡Quedan {stockRestante} disponibles!
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-[#16424B] bg-[#F8F7F4] px-3 py-1 rounded-full border border-[#E6E2D8] tabular-nums">
                      Stock: {producto.stock} u.
                    </span>
                  )}
                </div>
              </div>

              {cantidadEnCarrito > 0 && !agotadoEnInventario && !noDisponible && (
                <p className="text-xs text-[#5B6168] mt-2 tabular-nums">
                  {conControl
                    ? `En tu pedido: ${cantidadEnCarrito} u. Podés agregar hasta ${stockRestante} más.`
                    : `En tu pedido: ${cantidadEnCarrito} u. (máximo ${MAXIMO_SIN_CONTROL_STOCK} u. por pedido).`}
                </p>
              )}

              <div className="mt-4 pt-4 border-t border-[#E6E2D8]">
                <h4 className="text-xs font-medium text-[#5B6168] mb-1.5">
                  Descripción
                </h4>
                <p className="text-sm text-[#141619]/85 leading-relaxed">
                  {producto.descripcionLarga ||
                    producto.descripcionCorta ||
                    'Sin descripción adicional.'}
                </p>
              </div>

              {producto.sku && (
                <p className="text-[11px] text-[#5B6168] mt-3">
                  SKU: <span className="font-mono text-[#141619]">{producto.sku}</span>
                </p>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E6E2D8]">
              {!bloqueadoCompra && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5B6168]">
                    Cantidad
                  </span>
                  <div className="inline-flex items-center rounded-full border border-[#E6E2D8] bg-[#F8F7F4] p-1">
                    <button
                      type="button"
                      disabled={cantidadEfectiva <= 1}
                      onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                      aria-label="Restar una unidad"
                      className="w-8 h-8 flex items-center justify-center text-[#141619] hover:bg-white rounded-full transition-colors disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-semibold text-[#141619] tabular-nums">
                      {cantidadEfectiva}
                    </span>
                    <button
                      type="button"
                      disabled={cantidadEfectiva >= stockRestante}
                      onClick={() =>
                        setCantidad((c) => Math.min(stockRestante, c + 1))
                      }
                      aria-label="Sumar una unidad"
                      className="w-8 h-8 flex items-center justify-center text-[#141619] hover:bg-white rounded-full transition-colors disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {errorAgregar && (
                <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {errorAgregar}
                </p>
              )}

              <button
                type="button"
                disabled={bloqueadoCompra}
                onClick={handleAgregar}
                className={`w-full py-3 px-5 rounded-full font-medium text-sm transition-colors flex items-center justify-center gap-2 ${
                  bloqueadoCompra
                    ? 'bg-[#EFECE4] text-[#5B6168] cursor-not-allowed'
                    : agregado
                    ? 'bg-[#0F3138] text-white cursor-pointer'
                    : 'bg-[#16424B] hover:bg-[#0F3138] text-white cursor-pointer'
                }`}
              >
                {agregado ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Agregado al pedido</span>
                  </>
                ) : maximoEnCarrito ? (
                  <span>Ya tenés el máximo permitido en tu pedido</span>
                ) : agotadoEnInventario || noDisponible ? (
                  <span>No disponible para agregar</span>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span className="tabular-nums">
                      {esPrecioAConsultar
                        ? 'Agregar al pedido (A consultar)'
                        : `Agregar al pedido (${formatearMoneda(producto.precio * cantidadEfectiva)})`}
                    </span>
                  </>
                )}
              </button>

              {whatsappOk ? (
                <a
                  href={enlaceWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-full font-medium text-xs text-[#16424B] bg-[#F8F7F4] border border-[#E6E2D8] hover:bg-[#EFECE4] transition-colors flex items-center justify-center gap-2 text-center"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Consultar por este producto en WhatsApp</span>
                </a>
              ) : (
                <p className="w-full py-2.5 px-3 rounded-xl text-xs text-[#B46927] bg-[#FBF6F0] border border-[#E6E2D8] text-center">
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
