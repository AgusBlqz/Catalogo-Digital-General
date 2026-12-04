'use client';

// Pestaña de gestión de pedidos: filtros, detalle con "A consultar", confirmar y cancelar con reposición

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ClipboardList,
  AlertTriangle,
  Search,
} from 'lucide-react';
import type {
  DetalleFaltanteStock,
  EstadoPedido,
  Pedido,
} from '@/src/types/producto';
import { formatearFechaHora, formatearMoneda } from '@/src/lib/formato';
import { normalizarTextoBusqueda } from '@/src/lib/validacion';

interface TabPedidosProps {
  pedidos: Pedido[];
  alRecargarTodo: () => Promise<void>;
  alExito: (mensaje: string) => void;
  alError: (mensaje: string) => void;
}

type FiltroEstado = 'Todos' | EstadoPedido;

export default function TabPedidos({
  pedidos,
  alRecargarTodo,
  alExito,
  alError,
}: TabPedidosProps): React.JSX.Element {
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('Todos');
  const [busqueda, setBusqueda] = useState<string>('');
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [faltantesPorPedido, setFaltantesPorPedido] = useState<
    Record<string, { mensaje: string; faltantes: DetalleFaltanteStock[] }>
  >({});
  const [pedidoACancelarConfirmado, setPedidoACancelarConfirmado] =
    useState<Pedido | null>(null);

  const conteos = useMemo(() => {
    let pend = 0;
    let conf = 0;
    let canc = 0;
    for (const p of pedidos) {
      if (p.estado === 'Pendiente') pend++;
      else if (p.estado === 'Confirmado') conf++;
      else canc++;
    }
    return {
      Todos: pedidos.length,
      Pendiente: pend,
      Confirmado: conf,
      Cancelado: canc,
    };
  }, [pedidos]);

  const pedidosFiltrados = useMemo(() => {
    const q = normalizarTextoBusqueda(busqueda);
    return pedidos.filter((p) => {
      if (filtroEstado !== 'Todos' && p.estado !== filtroEstado) return false;
      if (q) {
        const coincideId = normalizarTextoBusqueda(p.id).includes(q);
        const coincideNombre = normalizarTextoBusqueda(p.cliente.nombre).includes(q);
        if (!coincideId && !coincideNombre) return false;
      }
      return true;
    });
  }, [pedidos, filtroEstado, busqueda]);

  const ejecutarAccionPedido = async (
    id: string,
    accion: 'confirmar' | 'cancelar'
  ): Promise<void> => {
    if (procesandoId) return;
    setProcesandoId(id);
    setFaltantesPorPedido((prev) => {
      const copia = { ...prev };
      delete copia[id];
      return copia;
    });

    try {
      const res = await fetch(`/api/pedidos/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
        faltantes?: DetalleFaltanteStock[];
      };

      if (!res.ok || !data.exito) {
        if (Array.isArray(data.faltantes) && data.faltantes.length > 0) {
          setFaltantesPorPedido((prev) => ({
            ...prev,
            [id]: {
              mensaje:
                data.mensaje ||
                'Stock insuficiente para confirmar este pedido.',
              faltantes: data.faltantes!,
            },
          }));
        } else {
          alError(data.mensaje || 'No se pudo actualizar el pedido.');
        }
        return;
      }

      setPedidoACancelarConfirmado(null);
      await alRecargarTodo();
      alExito(
        data.mensaje ||
          (accion === 'confirmar'
            ? `Pedido ${id} confirmado y actualizado en el inventario.`
            : `Pedido ${id} cancelado.`)
      );
    } catch {
      alError('Error de conexión al actualizar el pedido.');
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-[#E6E2D8] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['Todos', 'Pendiente', 'Confirmado', 'Cancelado'] as FiltroEstado[]).map(
            (est) => {
              const activo = filtroEstado === est;
              return (
                <button
                  key={est}
                  type="button"
                  onClick={() => setFiltroEstado(est)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    activo
                      ? 'bg-[#16424B] text-white'
                      : 'bg-[#F8F7F4] text-[#5B6168] hover:text-[#141619] border border-[#E6E2D8]'
                  }`}
                >
                  <span>{est}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                      activo
                        ? 'bg-white/15 text-white'
                        : 'bg-white text-[#5B6168]'
                    }`}
                  >
                    {conteos[est]}
                  </span>
                </button>
              );
            }
          )}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#5B6168] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por código (PED-...) o cliente"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
          />
        </div>
      </div>

      {/* Listado */}
      {pedidosFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6E2D8] p-12 text-center text-[#5B6168]">
          <ClipboardList className="w-10 h-10 mx-auto mb-2 text-[#5B6168]/50" />
          <p className="font-display text-base font-semibold text-[#141619]">
            No hay pedidos registrados con ese filtro
          </p>
          <p className="text-xs text-[#5B6168] mt-1">
            Los pedidos enviados desde el carrito del catálogo aparecerán aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pedidosFiltrados.map((ped) => {
            const errorFaltante = faltantesPorPedido[ped.id];
            const estaProcesando = procesandoId === ped.id;
            const hayAConsultar = ped.items.some((it) => it.precioUnitario <= 0);

            return (
              <article
                key={ped.id}
                className="bg-white rounded-2xl border border-[#E6E2D8] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E2D8]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-base font-bold text-[#141619]">
                        {ped.id}
                      </span>

                      {ped.estado === 'Pendiente' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FBF6F0] text-[#B46927] border border-[#E6E2D8]">
                          <Clock className="w-3.5 h-3.5" /> Pendiente
                        </span>
                      )}
                      {ped.estado === 'Confirmado' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F8F7F4] text-[#16424B] border border-[#16424B]/30">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Confirmado
                        </span>
                      )}
                      {ped.estado === 'Cancelado' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EFECE4] text-[#5B6168] border border-[#E6E2D8]">
                          <XCircle className="w-3.5 h-3.5" /> Cancelado
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#5B6168] flex flex-wrap gap-x-4 gap-y-1">
                      <span>Creado: {formatearFechaHora(ped.fechaCreacion)}</span>
                      {ped.fechaConfirmacion && (
                        <span>
                          Confirmado: {formatearFechaHora(ped.fechaConfirmacion)}
                        </span>
                      )}
                      {ped.fechaCancelacion && (
                        <span>
                          Cancelado: {formatearFechaHora(ped.fechaCancelacion)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="block text-[11px] text-[#5B6168]">
                      {hayAConsultar && ped.total > 0
                        ? 'Subtotal con precio'
                        : 'Total'}
                    </span>
                    <span className="font-display text-xl font-semibold text-[#141619] tabular-nums">
                      {formatearMoneda(ped.total)}
                    </span>
                  </div>
                </div>

                {/* Datos del cliente */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-[#F8F7F4] rounded-xl p-3 border border-[#E6E2D8]">
                  <div>
                    <span className="text-[#5B6168]">Cliente: </span>
                    <strong className="text-[#141619]">{ped.cliente.nombre}</strong>
                  </div>
                  <div>
                    <span className="text-[#5B6168]">Entrega: </span>
                    <span className="text-[#141619]">
                      {ped.cliente.direccion || 'No especificada'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#5B6168]">Notas: </span>
                    <span className="text-[#141619]">
                      {ped.cliente.observaciones || 'Sin observaciones'}
                    </span>
                  </div>
                </div>

                {/* Detalle de productos */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-[#5B6168] border-b border-[#E6E2D8]">
                      <tr>
                        <th className="py-1.5 pr-3 font-medium">Producto</th>
                        <th className="py-1.5 px-3 font-medium text-right">Cant.</th>
                        <th className="py-1.5 px-3 font-medium text-right">
                          Precio u.
                        </th>
                        <th className="py-1.5 pl-3 font-medium text-right">
                          Subtotal
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E2D8]/70">
                      {ped.items.map((item, idx) => (
                        <tr key={`${item.productoId}-${idx}`}>
                          <td className="py-2 pr-3">
                            <span className="font-medium text-[#141619]">
                              {item.nombre}
                            </span>
                            {item.sku && (
                              <span className="ml-2 font-mono text-[11px] text-[#5B6168]">
                                {item.sku}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#141619]">
                            {item.cantidad}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums text-[#5B6168]">
                            {formatearMoneda(item.precioUnitario)}
                          </td>
                          <td className="py-2 pl-3 text-right tabular-nums font-semibold text-[#141619]">
                            {item.precioUnitario > 0
                              ? formatearMoneda(item.subtotal)
                              : 'A consultar'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Error de stock al confirmar */}
                {errorFaltante && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 space-y-1.5">
                    <div className="flex items-start gap-2 font-semibold">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{errorFaltante.mensaje}</span>
                    </div>
                    <ul className="list-disc list-inside pl-1 text-rose-800">
                      {errorFaltante.faltantes.map((f) => (
                        <li key={f.productoId}>
                          <strong>{f.nombre}:</strong> {f.motivo}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Botones de transición */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E6E2D8]">
                  {ped.estado === 'Pendiente' && (
                    <>
                      <button
                        type="button"
                        disabled={estaProcesando}
                        onClick={() => ejecutarAccionPedido(ped.id, 'cancelar')}
                        className="px-4 py-2 rounded-full text-xs font-medium border border-[#E6E2D8] text-[#5B6168] hover:bg-[#EFECE4] hover:text-[#141619] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Cancelar pedido
                      </button>
                      <button
                        type="button"
                        disabled={estaProcesando}
                        onClick={() => ejecutarAccionPedido(ped.id, 'confirmar')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#16424B] hover:bg-[#0F3138] text-white transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {estaProcesando
                            ? 'Confirmando...'
                            : 'Confirmar compra y descontar stock'}
                        </span>
                      </button>
                    </>
                  )}

                  {ped.estado === 'Confirmado' && (
                    <button
                      type="button"
                      disabled={estaProcesando}
                      onClick={() => setPedidoACancelarConfirmado(ped)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Cancelar pedido y reponer stock</span>
                    </button>
                  )}

                  {ped.estado === 'Cancelado' && (
                    <span className="text-xs text-[#5B6168]">
                      Estado final cerrado
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de confirmación para cancelar un pedido ya Confirmado */}
      {pedidoACancelarConfirmado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#141619]/50 backdrop-blur-xs"
            onClick={() =>
              !procesandoId && setPedidoACancelarConfirmado(null)
            }
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar cancelación de pedido confirmado"
            className="relative w-full max-w-md bg-white border border-[#E6E2D8] rounded-3xl shadow-2xl p-6 z-10 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#FBF6F0] border border-[#E6E2D8] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#B46927]" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-[#141619]">
                  Cancelar pedido confirmado {pedidoACancelarConfirmado.id}
                </h3>
                <p className="text-xs sm:text-sm text-[#5B6168]">
                  Este pedido ya había sido confirmado. Al cancelarlo, se repondrán automáticamente las unidades en productos con control de stock y el pedido quedará cerrado de forma irreversible.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={Boolean(procesandoId)}
                onClick={() => setPedidoACancelarConfirmado(null)}
                className="px-4 py-2 rounded-full text-xs sm:text-sm font-medium text-[#5B6168] hover:bg-[#EFECE4] cursor-pointer"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={Boolean(procesandoId)}
                onClick={() =>
                  ejecutarAccionPedido(pedidoACancelarConfirmado.id, 'cancelar')
                }
                className="px-5 py-2 rounded-full text-xs sm:text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
              >
                {procesandoId ? 'Cancelando...' : 'Sí, cancelar y reponer stock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
