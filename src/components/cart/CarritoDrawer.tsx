'use client';

// Drawer lateral del carrito: validación de cliente, stock/a pedido, registro Pendiente y derivación a WhatsApp

import React, { useState } from 'react';
import {
  X,
  Trash2,
  ShoppingBag,
  Plus,
  Minus,
  Send,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Info,
} from 'lucide-react';
import { useCart } from '@/src/context/CartContext';
import {
  formatearMoneda,
  armarMensajeDesdePedido,
} from '@/src/lib/formato';
import {
  MAXIMO_SIN_CONTROL_STOCK,
  controlaStock,
  maximoUnidades,
} from '@/src/lib/stock';
import {
  generarEnlaceWhatsApp,
  tieneWhatsAppConfigurado,
} from '@/src/config/site';
import ImagenProducto from '@/src/components/ui/ImagenProducto';
import type { DetalleFaltanteStock, Pedido, Producto } from '@/src/types/producto';

export default function CarritoDrawer(): React.JSX.Element | null {
  const {
    items,
    abierto,
    cerrarCarrito,
    actualizarCantidad,
    eliminarProducto,
    vaciarCarrito,
    reconciliarConCatalogo,
    avisoReconciliacion,
    limpiarAvisoReconciliacion,
    totalUnidades,
    totalPrecio,
    tieneItemsAConsultar,
    tieneItemsConPrecio,
  } = useCart();

  const [nombreCliente, setNombreCliente] = useState<string>('');
  const [direccionEntrega, setDireccionEntrega] = useState<string>('');
  const [observaciones, setObservaciones] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);
  const [errorNombre, setErrorNombre] = useState<string>('');
  const [errorServidor, setErrorServidor] = useState<string>('');
  const [faltantesServidor, setFaltantesServidor] = useState<
    DetalleFaltanteStock[]
  >([]);
  const [pedidoRegistrado, setPedidoRegistrado] = useState<Pedido | null>(null);
  const [urlWhatsAppRespaldo, setUrlWhatsAppRespaldo] = useState<string>('');

  if (!abierto) return null;

  const handleCerrar = (): void => {
    setErrorNombre('');
    setErrorServidor('');
    setFaltantesServidor([]);
    setPedidoRegistrado(null);
    setUrlWhatsAppRespaldo('');
    cerrarCarrito();
  };

  const sincronizarCatalogoDesdeServidor = async (): Promise<void> => {
    try {
      const res = await fetch('/api/productos', { cache: 'no-store' });
      const data = (await res.json()) as { exito?: boolean; productos?: Producto[] };
      if (data.exito && Array.isArray(data.productos)) {
        reconciliarConCatalogo(data.productos);
      }
    } catch {
      // El mensaje principal de error ya se muestra en pantalla
    }
  };

  const handleConfirmarPedido = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (items.length === 0 || enviando) return;

    const nombreLimpio = nombreCliente.trim();
    if (!nombreLimpio) {
      setErrorNombre('Ingresá tu nombre para poder registrar el pedido.');
      return;
    }

    setErrorNombre('');
    setErrorServidor('');
    setFaltantesServidor([]);
    setEnviando(true);

    try {
      const res = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((item) => ({
            productoId: item.producto.id,
            cantidad: item.cantidad,
          })),
          cliente: {
            nombre: nombreLimpio,
            direccion: direccionEntrega.trim() || undefined,
            observaciones: observaciones.trim() || undefined,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
        faltantes?: DetalleFaltanteStock[];
        pedido?: Pedido;
      };

      if (!res.ok || !data.exito || !data.pedido) {
        setErrorServidor(
          data.mensaje ||
            'No pudimos registrar el pedido. Revisá la disponibilidad e intentá nuevamente.'
        );
        setFaltantesServidor(Array.isArray(data.faltantes) ? data.faltantes : []);
        await sincronizarCatalogoDesdeServidor();
        return;
      }

      const pedidoCreado = data.pedido;
      const mensajeWa = armarMensajeDesdePedido(pedidoCreado);
      const whatsappOk = tieneWhatsAppConfigurado();
      const urlWa = whatsappOk ? generarEnlaceWhatsApp(mensajeWa) : '';

      vaciarCarrito();
      setNombreCliente('');
      setDireccionEntrega('');
      setObservaciones('');
      setPedidoRegistrado(pedidoCreado);
      setUrlWhatsAppRespaldo(urlWa);

      if (urlWa) {
        window.open(urlWa, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setErrorServidor(
        'Ocurrió un error de conexión al registrar el pedido. Intentá nuevamente.'
      );
    } finally {
      setEnviando(false);
    }
  };

  const resumenPedidoRegistradoTieneAConsultar = Boolean(
    pedidoRegistrado?.items.some((it) => it.precioUnitario <= 0)
  );

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-[#141619]/45 backdrop-blur-xs transition-opacity"
        onClick={handleCerrar}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-8 sm:pl-10">
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Carrito de compras"
          className="w-screen max-w-md bg-white border-l border-[#E6E2D8] shadow-2xl flex flex-col justify-between"
        >
          {/* Cabecera */}
          <div className="p-5 border-b border-[#0F3138] flex items-center justify-between bg-[#16424B] text-white">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-[#F8F7F4]" />
              <h2 className="font-display text-lg font-semibold tracking-tight">
                {pedidoRegistrado
                  ? `Pedido ${pedidoRegistrado.id}`
                  : `Tu pedido (${totalUnidades} ${totalUnidades === 1 ? 'artículo' : 'artículos'})`}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleCerrar}
              aria-label="Cerrar pedido"
              className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cuerpo */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {avisoReconciliacion && !pedidoRegistrado && (
              <div className="rounded-xl border border-[#E6E2D8] bg-[#FBF6F0] p-3 text-xs text-[#141619] flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-[#B46927] shrink-0 mt-0.5" />
                  <span>{avisoReconciliacion}</span>
                </div>
                <button
                  type="button"
                  onClick={limpiarAvisoReconciliacion}
                  className="text-[#5B6168] hover:text-[#141619] p-0.5 cursor-pointer"
                  aria-label="Cerrar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {errorServidor && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-2">
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorServidor}</span>
                </div>
                {faltantesServidor.length > 0 && (
                  <ul className="list-disc list-inside space-y-1 text-rose-800 pl-1">
                    {faltantesServidor.map((f) => (
                      <li key={f.productoId}>
                        <span className="font-semibold">{f.nombre}:</span> {f.motivo}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {pedidoRegistrado ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#F8F7F4] border border-[#E6E2D8] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-[#16424B]" />
                </div>

                <div className="space-y-2">
                  <span className="inline-block px-3 py-1 rounded-full bg-[#FBF6F0] border border-[#E6E2D8] text-[#B46927] text-xs font-medium">
                    Estado: Pendiente de confirmación
                  </span>
                  <h3 className="font-display text-xl font-semibold text-[#141619]">
                    Pedido registrado:{' '}
                    <span className="font-mono text-base">{pedidoRegistrado.id}</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5B6168] max-w-xs mx-auto leading-relaxed">
                    {pedidoRegistrado.total > 0 ? (
                      <>
                        Guardamos tu solicitud por{' '}
                        <span className="font-semibold text-[#141619] tabular-nums">
                          {formatearMoneda(pedidoRegistrado.total)}
                        </span>
                        {resumenPedidoRegistradoTieneAConsultar
                          ? ' (más ítems con precio a consultar).'
                          : '.'}{' '}
                      </>
                    ) : (
                      'Guardamos tu solicitud con precio a consultar. '
                    )}
                    Enviá el detalle por WhatsApp para coordinar la entrega.
                  </p>
                </div>

                {urlWhatsAppRespaldo ? (
                  <a
                    href={urlWhatsAppRespaldo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-full font-medium text-sm text-white bg-[#16424B] hover:bg-[#0F3138] transition-colors flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Abrir pedido en WhatsApp</span>
                  </a>
                ) : (
                  <div className="w-full rounded-xl border border-[#E6E2D8] bg-[#FBF6F0] p-3.5 text-xs text-[#141619] text-left">
                    Falta configurar el número de WhatsApp del comercio en{' '}
                    <code>.env.local</code>. Tu pedido quedó registrado igual con el código{' '}
                    <strong className="font-mono">{pedidoRegistrado.id}</strong>.
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCerrar}
                  className="w-full py-2.5 px-4 rounded-full text-xs sm:text-sm font-medium text-[#141619] bg-[#EFECE4] hover:bg-[#E6E2D8] transition-colors cursor-pointer"
                >
                  Seguir explorando el catálogo
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 text-[#5B6168]">
                <div className="w-14 h-14 rounded-full bg-[#F8F7F4] border border-[#E6E2D8] flex items-center justify-center mb-3">
                  <ShoppingBag className="w-6 h-6 text-[#5B6168]" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#141619]">
                  Tu carrito está vacío
                </h3>
                <p className="text-xs sm:text-sm text-[#5B6168] max-w-xs mt-1">
                  Elegí los productos que necesites del catálogo y agregalos aquí para armar tu pedido.
                </p>
                <button
                  type="button"
                  onClick={handleCerrar}
                  className="mt-5 px-5 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#16424B] hover:bg-[#0F3138] rounded-full transition-colors cursor-pointer"
                >
                  Explorar catálogo
                </button>
              </div>
            ) : (
              <div className="space-y-4 divide-y divide-[#E6E2D8]">
                {items.map((item) => {
                  const conControl = controlaStock(item.producto);
                  const maximo = maximoUnidades(item.producto);
                  const maxAlcanzado = item.cantidad >= maximo;
                  const tienePrecio = item.producto.precio > 0;

                  return (
                    <div
                      key={item.producto.id}
                      className="pt-4 first:pt-0 flex gap-3.5 items-start"
                    >
                      <div className="relative w-16 h-20 shrink-0 rounded-xl overflow-hidden bg-[#EFECE4] border border-[#E6E2D8]">
                        <ImagenProducto
                          src={item.producto.imagenUrl}
                          alt={item.producto.nombre}
                          sizes="80px"
                          className="object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0">
                            <span className="text-[11px] text-[#5B6168]">
                              {item.producto.categoria}
                            </span>
                            <h4 className="text-sm font-medium text-[#141619] line-clamp-1">
                              {item.producto.nombre}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() => eliminarProducto(item.producto.id)}
                            aria-label={`Quitar ${item.producto.nombre} del carrito`}
                            className="text-[#5B6168] hover:text-rose-700 p-1 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs text-[#5B6168] mt-0.5 tabular-nums">
                          {formatearMoneda(item.producto.precio)}
                          {!conControl && (
                            <span className="ml-2 text-[#B46927]">
                              A pedido
                            </span>
                          )}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-full border border-[#E6E2D8] bg-[#F8F7F4] p-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                actualizarCantidad(item.producto.id, item.cantidad - 1)
                              }
                              aria-label="Disminuir cantidad"
                              className="w-7 h-7 flex items-center justify-center text-[#141619] hover:bg-white rounded-full transition-colors cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-semibold text-[#141619] tabular-nums">
                              {item.cantidad}
                            </span>
                            <button
                              type="button"
                              disabled={maxAlcanzado}
                              onClick={() =>
                                actualizarCantidad(item.producto.id, item.cantidad + 1)
                              }
                              aria-label="Aumentar cantidad"
                              className="w-7 h-7 flex items-center justify-center text-[#141619] hover:bg-white rounded-full transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="text-sm font-semibold text-[#141619] tabular-nums">
                            {tienePrecio
                              ? formatearMoneda(item.producto.precio * item.cantidad)
                              : 'A consultar'}
                          </span>
                        </div>

                        {maxAlcanzado && (
                          <p className="text-[11px] text-[#B46927] mt-1 tabular-nums">
                            {conControl
                              ? `Límite de stock alcanzado (${item.producto.stock} disponibles)`
                              : `Máximo de ${MAXIMO_SIN_CONTROL_STOCK} unidades por pedido`}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Formulario y envío de pedido */}
          {items.length > 0 && !pedidoRegistrado && (
            <form
              onSubmit={handleConfirmarPedido}
              noValidate
              className="p-5 border-t border-[#E6E2D8] bg-[#F8F7F4] space-y-3"
            >
              <div className="space-y-2.5 text-xs">
                <div>
                  <label
                    htmlFor="nombreCliente"
                    className="block text-[#141619] font-medium mb-1"
                  >
                    Tu nombre *
                  </label>
                  <input
                    id="nombreCliente"
                    type="text"
                    required
                    value={nombreCliente}
                    onChange={(e) => {
                      setNombreCliente(e.target.value);
                      if (errorNombre) setErrorNombre('');
                    }}
                    placeholder="Ej: María Gómez"
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-xl focus:outline-none ${
                      errorNombre
                        ? 'border-rose-500 focus:border-rose-600'
                        : 'border-[#E6E2D8] focus:border-[#16424B]'
                    }`}
                  />
                  {errorNombre && (
                    <p className="text-[11px] text-rose-700 font-medium mt-1">
                      {errorNombre}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="direccionEntrega"
                    className="block text-[#5B6168] font-medium mb-1"
                  >
                    Dirección o modalidad de entrega (opcional)
                  </label>
                  <input
                    id="direccionEntrega"
                    type="text"
                    value={direccionEntrega}
                    onChange={(e) => setDireccionEntrega(e.target.value)}
                    placeholder="Ej: Av. Principal 123 o retiro en local"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E6E2D8] rounded-xl focus:outline-none focus:border-[#16424B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="observacionesPedido"
                    className="block text-[#5B6168] font-medium mb-1"
                  >
                    Notas adicionales (opcional)
                  </label>
                  <input
                    id="observacionesPedido"
                    type="text"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder="Ej: Horario de entrega o aclaraciones"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E6E2D8] rounded-xl focus:outline-none focus:border-[#16424B]"
                  />
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#E6E2D8] space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[#5B6168]">
                    {tieneItemsAConsultar && tieneItemsConPrecio
                      ? 'Subtotal (ítems con precio)'
                      : 'Total del pedido'}
                  </span>
                  <span className="font-display text-xl font-semibold text-[#141619] tabular-nums">
                    {tieneItemsConPrecio
                      ? formatearMoneda(totalPrecio)
                      : 'A consultar'}
                  </span>
                </div>
                {tieneItemsAConsultar && (
                  <p className="text-[11px] text-[#B46927]">
                    {tieneItemsConPrecio
                      ? 'Incluye artículos con precio a consultar.'
                      : 'Confirmaremos la cotización de estos artículos por WhatsApp.'}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={enviando}
                className="w-full py-3 px-4 rounded-full font-medium text-sm text-white bg-[#16424B] hover:bg-[#0F3138] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {enviando
                    ? 'Registrando pedido...'
                    : 'Enviar pedido por WhatsApp'}
                </span>
              </button>

              <div className="flex justify-between items-center text-[11px] text-[#5B6168]">
                <span>El stock se reserva al confirmar con la tienda</span>
                <button
                  type="button"
                  onClick={vaciarCarrito}
                  className="text-[#5B6168] hover:text-rose-700 underline transition-colors cursor-pointer"
                >
                  Vaciar carrito
                </button>
              </div>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
