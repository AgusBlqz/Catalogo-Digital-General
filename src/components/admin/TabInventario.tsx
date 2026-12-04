'use client';

// Pestaña de gestión de inventario: métricas, filtros, stock opcional, sincronización Excel local, importar/exportar/plantilla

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
  RefreshCw,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import type { Producto, ResultadoImportacion } from '@/src/types/producto';
import { formatearMoneda } from '@/src/lib/formato';
import { controlaStock, estaAgotado } from '@/src/lib/stock';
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

type FiltroEstadoProducto =
  | 'todos'
  | 'disponibles'
  | 'apedido'
  | 'agotados'
  | 'inactivos';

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

    if (
      limpio === '' ||
      !Number.isFinite(num) ||
      !Number.isInteger(num) ||
      num < 0
    ) {
      onErrorValidacion('El stock debe ser un número entero mayor o igual a 0.');
      setBorrador(null);
      return;
    }

    if (num === producto.stock) {
      setBorrador(null);
      return;
    }

    setGuardando(true);
    await onGuardarStock(producto.id, num);
    setGuardando(false);
    setBorrador(null);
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
        className="w-7 h-7 rounded-full bg-[#F8F7F4] border border-[#E6E2D8] hover:bg-[#EFECE4] text-[#141619] font-semibold transition-colors disabled:opacity-35 cursor-pointer"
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
        className={`w-14 px-1.5 py-1 text-center text-xs font-semibold border rounded-lg tabular-nums focus:outline-none focus:border-[#16424B] ${
          producto.stock <= 0
            ? 'border-rose-200 bg-rose-50 text-rose-700'
            : producto.stock <= 3
            ? 'border-[#E6E2D8] bg-[#FBF6F0] text-[#B46927]'
            : 'border-[#E6E2D8] bg-white text-[#141619]'
        }`}
      />

      <button
        type="button"
        disabled={guardando}
        onClick={() => ajustarDelta(1)}
        aria-label={`Sumar stock de ${producto.nombre}`}
        className="w-7 h-7 rounded-full bg-[#F8F7F4] border border-[#E6E2D8] hover:bg-[#EFECE4] text-[#141619] font-semibold transition-colors disabled:opacity-35 cursor-pointer"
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
  const [exportando, setExportando] = useState<
    'csv' | 'xlsx' | 'plantilla' | null
  >(null);
  const [sincronizandoLocal, setSincronizandoLocal] = useState<boolean>(false);
  const [reporteSyncLocal, setReporteSyncLocal] =
    useState<ResultadoImportacion | null>(null);

  const categoriasExistentes = useMemo(
    () => extraerCategorias(productos),
    [productos]
  );

  const resumen = useMemo(() => {
    let disponiblesConStock = 0;
    let aPedido = 0;
    let agotados = 0;
    let inactivos = 0;

    for (const p of productos) {
      if (!p.disponible) inactivos++;
      else if (estaAgotado(p)) agotados++;
      else if (!controlaStock(p)) aPedido++;
      else disponiblesConStock++;
    }

    return {
      total: productos.length,
      disponibles: disponiblesConStock + aPedido,
      disponiblesConStock,
      aPedido,
      agotados,
      inactivos,
    };
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const q = normalizarTextoBusqueda(busqueda);
    const catNorm =
      filtroCategoria !== 'todas'
        ? normalizarTextoBusqueda(filtroCategoria)
        : '';

    return productos.filter((p) => {
      const agotado = estaAgotado(p);
      const conControl = controlaStock(p);

      if (filtroEstado === 'disponibles' && (!p.disponible || agotado)) {
        return false;
      }
      if (filtroEstado === 'apedido' && (!p.disponible || conControl)) {
        return false;
      }
      if (filtroEstado === 'agotados' && (!p.disponible || !agotado)) {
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
          p.id,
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
          ? 'Producto actualizado y sincronizado con data/catalogo.xlsx.'
          : 'Producto creado y sincronizado con data/catalogo.xlsx.'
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

  const descargarArchivo = async (
    formato: 'csv' | 'xlsx' | 'plantilla'
  ): Promise<void> => {
    if (exportando) return;
    setExportando(formato);
    try {
      const res = await fetch(`/api/productos/exportar?formato=${formato}`);
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { mensaje?: string };
        alError(err.mensaje || 'No se pudo generar el archivo.');
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        formato === 'plantilla'
          ? 'plantilla-catalogo-multicategoria.xlsx'
          : formato === 'xlsx'
          ? 'inventario-catalogo.xlsx'
          : 'inventario-catalogo.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alError('Error de conexión al descargar el archivo.');
    } finally {
      setExportando(null);
    }
  };

  const sincronizarDesdeExcelLocal = async (): Promise<void> => {
    if (sincronizandoLocal) return;
    setSincronizandoLocal(true);
    setReporteSyncLocal(null);
    try {
      const res = await fetch('/api/productos/sincronizar-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modo: 'reemplazar' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        mensaje?: string;
        resultado?: ResultadoImportacion;
      };

      if (!res.ok || !data.exito || !data.resultado) {
        alError(
          data.mensaje ||
            'No se pudo sincronizar desde data/catalogo.xlsx.'
        );
        return;
      }

      setReporteSyncLocal(data.resultado);
      await alRecargar();
      alExito(
        `Sincronizado desde data/catalogo.xlsx (${data.resultado.creados} creados, ${data.resultado.actualizados} actualizados, ${data.resultado.omitidos} omitidos).`
      );
    } catch {
      alError('Error de conexión al sincronizar con data/catalogo.xlsx.');
    } finally {
      setSincronizandoLocal(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Métricas rápidas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-[#E6E2D8] p-4">
          <span className="text-xs text-[#5B6168]">Total inventario</span>
          <p className="font-display text-2xl font-semibold text-[#141619] tabular-nums mt-0.5">
            {resumen.total}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E6E2D8] p-4">
          <span className="text-xs text-[#16424B] font-medium">Disponibles</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <p className="font-display text-2xl font-semibold text-[#16424B] tabular-nums">
              {resumen.disponibles}
            </p>
            {resumen.aPedido > 0 && (
              <span className="text-[11px] text-[#B46927]">
                ({resumen.aPedido} a pedido)
              </span>
            )}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E6E2D8] p-4">
          <span className="text-xs text-rose-700 font-medium">Agotados</span>
          <p className="font-display text-2xl font-semibold text-rose-700 tabular-nums mt-0.5">
            {resumen.agotados}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E6E2D8] p-4">
          <span className="text-xs text-[#5B6168] font-medium">Inactivos</span>
          <p className="font-display text-2xl font-semibold text-[#5B6168] tabular-nums mt-0.5">
            {resumen.inactivos}
          </p>
        </div>
      </div>

      {/* Barra de acciones y filtros */}
      <div className="bg-white rounded-2xl border border-[#E6E2D8] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setProductoEnEdicion(null);
                setModalProductoAbierto(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#16424B] hover:bg-[#0F3138] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo producto</span>
            </button>

            <button
              type="button"
              onClick={() => setModalImportarAbierto(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#141619] border border-[#E6E2D8] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#16424B]" />
              <span>Importar Excel / CSV</span>
            </button>

            <button
              type="button"
              disabled={sincronizandoLocal}
              onClick={sincronizarDesdeExcelLocal}
              title="Lee cambios realizados en data/catalogo.xlsx y actualiza el catálogo"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FBF6F0] hover:bg-[#EFECE4] text-[#B46927] border border-[#E6E2D8] text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${sincronizandoLocal ? 'animate-spin' : ''}`}
              />
              <span>
                {sincronizandoLocal
                  ? 'Sincronizando...'
                  : 'Sincronizar desde Excel local'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportando !== null}
              onClick={() => descargarArchivo('xlsx')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6E2D8] bg-white hover:bg-[#F8F7F4] text-[#141619] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#16424B]" />
              <span>
                {exportando === 'xlsx' ? 'Exportando...' : 'Exportar Excel'}
              </span>
            </button>

            <button
              type="button"
              disabled={exportando !== null}
              onClick={() => descargarArchivo('csv')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6E2D8] bg-white hover:bg-[#F8F7F4] text-[#141619] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#5B6168]" />
              <span>{exportando === 'csv' ? 'Exportando...' : 'Exportar CSV'}</span>
            </button>

            <button
              type="button"
              disabled={exportando !== null}
              onClick={() => descargarArchivo('plantilla')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6E2D8] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#16424B] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>
                {exportando === 'plantilla'
                  ? 'Descargando...'
                  : 'Plantilla Excel'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#E6E2D8]">
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por ID, nombre, SKU, marca o categoría..."
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
          />

          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            aria-label="Filtrar por categoría"
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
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
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
          >
            <option value="todos">Todos los estados ({resumen.total})</option>
            <option value="disponibles">
              Disponibles ({resumen.disponibles})
            </option>
            <option value="apedido">A pedido ({resumen.aPedido})</option>
            <option value="agotados">Agotados ({resumen.agotados})</option>
            <option value="inactivos">Inactivos ({resumen.inactivos})</option>
          </select>
        </div>
      </div>

      {/* Reporte de sincronización local si hubo ejecución reciente */}
      {reporteSyncLocal && (
        <div className="rounded-2xl border border-[#E6E2D8] bg-white p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2 font-medium text-[#141619]">
              <FileSpreadsheet className="w-4 h-4 text-[#16424B]" />
              <span>
                Resultado de <code>data/catalogo.xlsx</code>: {reporteSyncLocal.creados} creados,{' '}
                {reporteSyncLocal.actualizados} actualizados, {reporteSyncLocal.omitidos} omitidos
                {(reporteSyncLocal.imagenesExtraidas ?? 0) > 0
                  ? `, ${reporteSyncLocal.imagenesExtraidas} imágenes extraídas`
                  : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReporteSyncLocal(null)}
              aria-label="Cerrar reporte"
              className="text-[#5B6168] hover:text-[#141619] p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {reporteSyncLocal.errores.length > 0 && (
            <ul className="space-y-1 text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
              {reporteSyncLocal.errores.map((err, i) => (
                <li key={`${err.hoja ?? 'h'}-${err.fila}-${i}`}>
                  <strong className="font-mono">
                    {err.hoja ? `${err.hoja} · ` : ''}Fila {err.fila}
                  </strong>
                  {err.referencia ? ` (${err.referencia})` : ''}: {err.motivo}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Tabla */}
      <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-hidden">
        {productosFiltrados.length === 0 ? (
          <div className="text-center py-12 text-[#5B6168]">
            <Package className="w-10 h-10 mx-auto mb-2 text-[#5B6168]/50" />
            <p className="font-display text-base font-semibold text-[#141619]">
              No hay productos para mostrar
            </p>
            <p className="text-xs text-[#5B6168] mt-1">
              Ajustá los filtros o creá un producto nuevo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F8F7F4] text-[#5B6168] font-medium border-b border-[#E6E2D8] text-xs">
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
              <tbody className="divide-y divide-[#E6E2D8]">
                {productosFiltrados.map((prod) => {
                  const conControl = controlaStock(prod);
                  const agotado = estaAgotado(prod);

                  return (
                    <tr
                      key={prod.id}
                      className={`hover:bg-[#F8F7F4]/70 transition-colors ${
                        !prod.disponible ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[210px]">
                          <div className="relative w-11 h-14 rounded-lg bg-[#EFECE4] overflow-hidden shrink-0 border border-[#E6E2D8]">
                            <ImagenProducto
                              src={prod.imagenUrl}
                              alt={prod.nombre}
                              sizes="44px"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#141619] line-clamp-1">
                              {prod.nombre}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5B6168]">
                              <span className="font-mono">{prod.id}</span>
                              {prod.marca && <span>{prod.marca}</span>}
                              {prod.sku && (
                                <span className="font-mono text-[#16424B]">
                                  {prod.sku}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="inline-block bg-[#F8F7F4] border border-[#E6E2D8] text-[#141619] px-2.5 py-1 rounded-full text-xs">
                          {prod.categoria}
                        </span>
                        {prod.subcategoria && (
                          <span className="block text-[11px] text-[#5B6168] mt-0.5 pl-1">
                            {prod.subcategoria}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 font-semibold text-[#141619] tabular-nums whitespace-nowrap">
                        {formatearMoneda(prod.precio)}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {conControl ? (
                          <ControlStockFila
                            producto={prod}
                            onGuardarStock={actualizarStockRapido}
                            onErrorValidacion={alError}
                          />
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#FBF6F0] text-[#B46927] border border-[#E6E2D8]">
                            A pedido (hasta 99 u.)
                          </span>
                        )}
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
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                            prod.disponible
                              ? 'bg-white border-[#E6E2D8] text-[#141619] hover:bg-[#F8F7F4]'
                              : 'bg-[#EFECE4] border-[#E6E2D8] text-[#5B6168]'
                          }`}
                        >
                          {prod.disponible ? (
                            <>
                              <Eye className="w-3.5 h-3.5 text-[#16424B]" />
                              <span>Activo</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5 text-[#5B6168]" />
                              <span>Oculto</span>
                            </>
                          )}
                        </button>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {!prod.disponible ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5B6168] bg-[#EFECE4] px-2.5 py-0.5 rounded-full border border-[#E6E2D8]">
                            Inactivo
                          </span>
                        ) : agotado ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                            Agotado
                          </span>
                        ) : !conControl ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B46927] bg-[#FBF6F0] px-2.5 py-0.5 rounded-full border border-[#E6E2D8]">
                            A pedido
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16424B] bg-[#F8F7F4] px-2.5 py-0.5 rounded-full border border-[#E6E2D8]">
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
                            className="p-1.5 text-[#5B6168] hover:text-[#16424B] hover:bg-[#F8F7F4] rounded-full transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setProductoAEliminar(prod)}
                            aria-label={`Eliminar ${prod.nombre}`}
                            className="p-1.5 text-[#5B6168] hover:text-rose-700 hover:bg-rose-50 rounded-full transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
            className="fixed inset-0 bg-[#141619]/50 backdrop-blur-xs"
            onClick={() => !eliminando && setProductoAEliminar(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar eliminación"
            className="relative w-full max-w-md bg-white border border-[#E6E2D8] rounded-3xl shadow-2xl p-6 z-10 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5 text-rose-600" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-[#141619]">
                  Eliminar producto
                </h3>
                <p className="text-xs sm:text-sm text-[#5B6168]">
                  ¿Confirmás eliminar <strong className="text-[#141619]">{productoAEliminar.nombre}</strong> del inventario? Esta acción no se puede deshacer.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={eliminando}
                onClick={() => setProductoAEliminar(null)}
                className="px-4 py-2 rounded-full text-xs sm:text-sm font-medium text-[#5B6168] hover:bg-[#EFECE4] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminando}
                onClick={confirmarEliminar}
                className="px-5 py-2 rounded-full text-xs sm:text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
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
