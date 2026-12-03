'use client';

// Pestaña de gestión de inventario: tabla, filtros, restock rápido, toggle disponible, CRUD, import/export

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Upload,
  Download,
  Package,
  AlertCircle,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { formatearMoneda } from '@/src/lib/formato';
import {
  extraerCategorias,
  normalizarTextoBusqueda,
} from '@/src/lib/validacion';
import ImagenProducto from '@/src/components/ui/ImagenProducto';
import ModalProductoAdmin from '@/src/components/admin/ModalProductoAdmin';
import ModalImportarPlanilla from '@/src/components/admin/ModalImportarPlanilla';

interface TabInventarioProps {
  productos: Producto[];
  alRecargar: () => Promise<void>;
  alExito: (mensaje: string) => void;
  alError: (mensaje: string) => void;
}

type FiltroEstadoProducto = 'todos' | 'disponibles' | 'agotados' | 'inactivos';

interface ControlStockFilaProps {
  producto: Producto;
  onGuardarStock: (id: string, stock: number) => Promise<boolean>;
  onErrorValidacion: (msg: string) => void;
}

function ControlStockFila({
  producto,
  onGuardarStock,
  onErrorValidacion,
}: ControlStockFilaProps): React.JSX.Element {
  const [borrador, setBorrador] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<boolean>(false);

  const valorMostrado = borrador !== null ? borrador : String(producto.stock);

  const aplicarNuevoStock = async (valorTexto: string): Promise<void> => {
    if (guardando) return;
    const limpio = valorTexto.trim();
    const num = Number(limpio);

    if (limpio === '' || !Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
      onErrorValidacion('El stock debe ser un número entero mayor o igual a 0.');
      setBorrador(null);
      return;
    }

    if (num === producto.stock) {
      setBorrador(null);
      return;
    }

    setGuardando(true);
    const ok = await onGuardarStock(producto.id, num);
    setGuardando(false);
    // Si falla, el padre no cambia producto.stock y al limpiar borrador se revierte visualmente
    setBorrador(null);
    if (!ok) {
      // Ya notificado por el padre
    }
  };

  const ajustarDelta = async (delta: number): Promise<void> => {
    if (guardando) return;
    const siguiente = producto.stock + delta;
    if (siguiente < 0) {
      onErrorValidacion('El stock no puede ser menor a 0.');
      return;
    }
    setGuardando(true);
    await onGuardarStock(producto.id, siguiente);
    setGuardando(false);
    setBorrador(null);
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        disabled={guardando || producto.stock <= 0}
        onClick={() => ajustarDelta(-1)}
        aria-label={`Restar stock de ${producto.nombre}`}
        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors disabled:opacity-35 cursor-pointer"
      >
        -
      </button>

      <input
        type="number"
        min={0}
        step={1}
        disabled={guardando}
        value={valorMostrado}
        aria-label={`Stock de ${producto.nombre}`}
        onChange={(e) => setBorrador(e.target.value)}
        onBlur={() => {
          if (borrador !== null) {
            void aplicarNuevoStock(borrador);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (borrador !== null) {
              void aplicarNuevoStock(borrador);
            }
          } else if (e.key === 'Escape') {
            setBorrador(null);
          }
        }}
        className={`w-14 px-1.5 py-1 text-center text-xs font-bold border rounded-lg tabular-nums focus:outline-none focus:border-slate-800 ${
          producto.stock <= 0
            ? 'border-rose-200 bg-rose-50 text-rose-700'
            : producto.stock <= 3
            ? 'border-amber-200 bg-amber-50 text-amber-800'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      />

      <button
        type="button"
        disabled={guardando}
        onClick={() => ajustarDelta(1)}
        aria-label={`Sumar stock de ${producto.nombre}`}
        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors disabled:opacity-35 cursor-pointer"
      >
        +
      </button>
    </div>
  );
}

export default function TabInventario({
  productos,
  alRecargar,
  alExito,
  alError,
}: TabInventarioProps): React.JSX.Element {
  const [busqueda, setBusqueda] = useState<string>('');
  const [filtroEstado, setFiltroEstado] =
    useState<FiltroEstadoProducto>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todas');

  const [modalProductoAbierto, setModalProductoAbierto] =
    useState<boolean>(false);
  const [productoEnEdicion, setProductoEnEdicion] = useState<Producto | null>(
    null
  );
  const [modalImportarAbierto, setModalImportarAbierto] =
    useState<boolean>(false);
  const [productoAEliminar, setProductoAEliminar] = useState<Producto | null>(
    null
  );
  const [eliminando, setEliminando] = useState<boolean>(false);
  const [exportando, setExportando] = useState<'csv' | 'xlsx' | null>(null);

  const categoriasExistentes = useMemo(
    () => extraerCategorias(productos),
    [productos]
  );

  const resumen = useMemo(() => {
    let disponibles = 0;
    let agotados = 0;
    let inactivos = 0;
    for (const p of productos) {
      if (!p.disponible) inactivos++;
      else if (p.stock <= 0) agotados++;
      else disponibles++;
    }
    return { total: productos.length, disponibles, agotados, inactivos };
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const q = normalizarTextoBusqueda(busqueda);
    const catNorm =
      filtroCategoria !== 'todas'
        ? normalizarTextoBusqueda(filtroCategoria)
        : '';

    return productos.filter((p) => {
      if (filtroEstado === 'disponibles' && (!p.disponible || p.stock <= 0)) {
        return false;
      }
      if (filtroEstado === 'agotados' && (!p.disponible || p.stock > 0)) {
        return false;
      }
      if (filtroEstado === 'inactivos' && p.disponible) {
        return false;
      }
      if (catNorm && normalizarTextoBusqueda(p.categoria) !== catNorm) {
        return false;
      }
      if (q) {
        const campos = [
          p.nombre,
          p.categoria,
          p.subcategoria ?? '',
          p.marca ?? '',
          p.sku ?? '',
        ];
        if (!campos.some((c) => normalizarTextoBusqueda(c).includes(q))) {
          return false;
        }
      }
      return true;
    });
  }, [productos, busqueda, filtroEstado, filtroCategoria]);

  const guardarProducto = async (
    datos: Partial<Producto>,
    esEdicion: boolean
  ): Promise<{ ok: boolean; mensaje?: string }> => {
    try {
      const res = await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: esEdicion ? 'modificar' : 'crear',
          producto: datos,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
      };

      if (!res.ok || !data.exito) {
        return { ok: false, mensaje: data.mensaje || 'Error al guardar.' };
      }

      setModalProductoAbierto(false);
      setProductoEnEdicion(null);
      await alRecargar();
      alExito(
        esEdicion
          ? 'Producto actualizado correctamente.'
          : 'Producto creado correctamente.'
      );
      return { ok: true };
    } catch {
      return { ok: false, mensaje: 'Error de conexión con el servidor.' };
    }
  };

  const actualizarStockRapido = async (
    id: string,
    stock: number
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'actualizar_stock',
          producto: { id, stock },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
      };

      if (!res.ok || !data.exito) {
        alError(data.mensaje || 'No se pudo actualizar el stock.');
        return false;
      }

      await alRecargar();
      alExito('Stock actualizado.');
      return true;
    } catch {
      alError('Error de conexión al actualizar stock.');
      return false;
    }
  };

  const alternarDisponible = async (prod: Producto): Promise<void> => {
    try {
      const res = await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'modificar',
          producto: { id: prod.id, disponible: !prod.disponible },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
      };
      if (!res.ok || !data.exito) {
        alError(data.mensaje || 'No se pudo cambiar la visibilidad.');
        return;
      }
      await alRecargar();
      alExito(
        !prod.disponible
          ? `"${prod.nombre}" ahora está visible en el catálogo.`
          : `"${prod.nombre}" quedó oculto (inactivo).`
      );
    } catch {
      alError('Error de conexión al cambiar visibilidad.');
    }
  };

  const confirmarEliminar = async (): Promise<void> => {
    if (!productoAEliminar || eliminando) return;
    setEliminando(true);
    try {
      const res = await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'eliminar',
          producto: { id: productoAEliminar.id },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
      };
      if (!res.ok || !data.exito) {
        alError(data.mensaje || 'No se pudo eliminar el producto.');
        return;
      }
      const nombreEliminado = productoAEliminar.nombre;
      setProductoAEliminar(null);
      await alRecargar();
      alExito(`"${nombreEliminado}" fue eliminado del inventario.`);
    } catch {
      alError('Error de conexión al eliminar el producto.');
    } finally {
      setEliminando(false);
    }
  };

  const descargarExportacion = async (formato: 'csv' | 'xlsx'): Promise<void> => {
    if (exportando) return;
    setExportando(formato);
    try {
      const res = await fetch(`/api/productos/exportar?formato=${formato}`);
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { mensaje?: string };
        alError(err.mensaje || 'No se pudo exportar el inventario.');
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        formato === 'xlsx'
          ? 'inventario-catalogo.xlsx'
          : 'inventario-catalogo.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alError('Error de conexión al exportar el archivo.');
    } finally {
      setExportando(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Resumen numérico */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500">Total inventario</span>
          <p className="text-2xl font-bold text-slate-950 tabular-nums mt-0.5">
            {resumen.total}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-teal-700 font-medium">Disponibles</span>
          <p className="text-2xl font-bold text-teal-800 tabular-nums mt-0.5">
            {resumen.disponibles}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-rose-700 font-medium">Agotados</span>
          <p className="text-2xl font-bold text-rose-700 tabular-nums mt-0.5">
            {resumen.agotados}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 font-medium">Inactivos</span>
          <p className="text-2xl font-bold text-slate-600 tabular-nums mt-0.5">
            {resumen.inactivos}
          </p>
        </div>
      </div>

      {/* Barra de acciones y filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setProductoEnEdicion(null);
                setModalProductoAbierto(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-teal-400" />
              <span>Nuevo producto</span>
            </button>

            <button
              type="button"
              onClick={() => setModalImportarAbierto(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-teal-700" />
              <span>Importar CSV / Excel</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportando !== null}
              onClick={() => descargarExportacion('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportando === 'csv' ? 'Exportando...' : 'Exportar CSV'}</span>
            </button>

            <button
              type="button"
              disabled={exportando !== null}
              onClick={() => descargarExportacion('xlsx')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {exportando === 'xlsx' ? 'Exportando...' : 'Exportar Excel (.xlsx)'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, SKU, marca o categoría..."
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#f6f7f9] border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
          />

          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            aria-label="Filtrar por categoría"
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#f6f7f9] border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
          >
            <option value="todas">Todas las categorías</option>
            {categoriasExistentes.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={filtroEstado}
            onChange={(e) =>
              setFiltroEstado(e.target.value as FiltroEstadoProducto)
            }
            aria-label="Filtrar por estado"
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#f6f7f9] border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
          >
            <option value="todos">Todos los estados ({resumen.total})</option>
            <option value="disponibles">
              Disponibles ({resumen.disponibles})
            </option>
            <option value="agotados">Agotados ({resumen.agotados})</option>
            <option value="inactivos">Inactivos ({resumen.inactivos})</option>
          </select>
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {productosFiltrados.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            <Package className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">
              No hay productos para mostrar
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Ajustá los filtros o creá un producto nuevo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#f6f7f9] text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">Producto</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Precio</th>
                  <th className="py-3 px-4 text-center">Restock rápido</th>
                  <th className="py-3 px-4">Visibilidad</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productosFiltrados.map((prod) => (
                  <tr
                    key={prod.id}
                    className={`hover:bg-slate-50/70 transition-colors ${
                      !prod.disponible ? 'opacity-75' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="relative w-11 h-11 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                          <ImagenProducto
                            src={prod.imagenUrl}
                            alt={prod.nombre}
                            sizes="44px"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 line-clamp-1">
                            {prod.nombre}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            {prod.marca && <span>{prod.marca}</span>}
                            {prod.sku && (
                              <span className="font-mono text-slate-600">
                                {prod.sku}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-block bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-xs font-medium">
                        {prod.categoria}
                      </span>
                      {prod.subcategoria && (
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          {prod.subcategoria}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatearMoneda(prod.precio)}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <ControlStockFila
                        producto={prod}
                        onGuardarStock={actualizarStockRapido}
                        onErrorValidacion={alError}
                      />
                    </td>

                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => alternarDisponible(prod)}
                        title={
                          prod.disponible
                            ? 'Clic para ocultar del catálogo público'
                            : 'Clic para publicar en el catálogo'
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          prod.disponible
                            ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {prod.disponible ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-teal-700" />
                            <span>Activo</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            <span>Oculto</span>
                          </>
                        )}
                      </button>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {!prod.disponible ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                          Inactivo
                        </span>
                      ) : prod.stock <= 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                          Agotado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
                          <Check className="w-3 h-3" /> Disponible
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setProductoEnEdicion(prod);
                            setModalProductoAbierto(true);
                          }}
                          aria-label={`Editar ${prod.nombre}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setProductoAEliminar(prod)}
                          aria-label={`Eliminar ${prod.nombre}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Alta/Edición */}
      {modalProductoAbierto && (
        <ModalProductoAdmin
          key={productoEnEdicion?.id ?? 'nuevo-producto'}
          productoInicial={productoEnEdicion}
          categoriasExistentes={categoriasExistentes}
          alCerrar={() => {
            setModalProductoAbierto(false);
            setProductoEnEdicion(null);
          }}
          alGuardar={guardarProducto}
        />
      )}

      {/* Modal Importación */}
      {modalImportarAbierto && (
        <ModalImportarPlanilla
          alCerrar={() => setModalImportarAbierto(false)}
          alCompletar={alRecargar}
        />
      )}

      {/* Confirmación de eliminación */}
      {productoAEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => !eliminando && setProductoAEliminar(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar eliminación"
            className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 z-10 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5 text-rose-600" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-950">
                  Eliminar producto
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  ¿Confirmás eliminar <strong>{productoAEliminar.nombre}</strong> del inventario? Esta acción no se puede deshacer.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={eliminando}
                onClick={() => setProductoAEliminar(null)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminando}
                onClick={confirmarEliminar}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
              >
                {eliminando ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
