'use client';

// Contenedor principal del panel administrativo (autenticación, pestañas y recarga sincronizada)

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  RefreshCw,
  LogOut,
  Package,
  ClipboardList,
  Check,
  AlertCircle,
  X,
} from 'lucide-react';
import type { Pedido, Producto } from '@/src/types/producto';
import AdminLogin from '@/src/components/admin/AdminLogin';
import TabInventario from '@/src/components/admin/TabInventario';
import TabPedidos from '@/src/components/admin/TabPedidos';

interface AdminPanelProps {
  autenticadoInicial: boolean;
  productosIniciales: Producto[];
  pedidosIniciales: Pedido[];
}

type PestanaAdmin = 'inventario' | 'pedidos';

export default function AdminPanel({
  autenticadoInicial,
  productosIniciales,
  pedidosIniciales,
}: AdminPanelProps): React.JSX.Element {
  const [autenticado, setAutenticado] = useState<boolean>(autenticadoInicial);
  const [productos, setProductos] = useState<Producto[]>(productosIniciales);
  const [pedidos, setPedidos] = useState<Pedido[]>(pedidosIniciales);
  const [pestana, setPestana] = useState<PestanaAdmin>('inventario');
  const [recargando, setRecargando] = useState<boolean>(false);
  const [mensajeExito, setMensajeExito] = useState<string>('');
  const [mensajeError, setMensajeError] = useState<string>('');

  const mostrarExito = useCallback((msg: string): void => {
    setMensajeError('');
    setMensajeExito(msg);
  }, []);

  const mostrarError = useCallback((msg: string): void => {
    setMensajeExito('');
    setMensajeError(msg);
  }, []);

  const recargarTodo = useCallback(async (): Promise<void> => {
    setRecargando(true);
    try {
      const [resProd, resPed] = await Promise.all([
        fetch('/api/productos?incluirInactivos=1', { cache: 'no-store' }),
        fetch('/api/pedidos', { cache: 'no-store' }),
      ]);

      if (resProd.status === 401 || resPed.status === 401) {
        setAutenticado(false);
        setProductos([]);
        setPedidos([]);
        return;
      }

      const [dataProd, dataPed] = (await Promise.all([
        resProd.json(),
        resPed.json(),
      ])) as [
        { exito?: boolean; productos?: Producto[]; mensaje?: string },
        { exito?: boolean; pedidos?: Pedido[]; mensaje?: string }
      ];

      if (dataProd.exito && Array.isArray(dataProd.productos)) {
        setProductos(dataProd.productos);
      } else if (dataProd.mensaje) {
        mostrarError(dataProd.mensaje);
      }

      if (dataPed.exito && Array.isArray(dataPed.pedidos)) {
        setPedidos(dataPed.pedidos);
      } else if (dataPed.mensaje) {
        mostrarError(dataPed.mensaje);
      }

      setAutenticado(true);
    } catch {
      mostrarError('No se pudo actualizar la información desde el servidor.');
    } finally {
      setRecargando(false);
    }
  }, [mostrarError]);

  const handleCerrarSesion = async (): Promise<void> => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => undefined);
    setAutenticado(false);
    setProductos([]);
    setPedidos([]);
    setMensajeExito('');
    setMensajeError('');
  };

  const pendientesCount = useMemo(
    () => pedidos.filter((p) => p.estado === 'Pendiente').length,
    [pedidos]
  );

  if (!autenticado) {
    return <AdminLogin alAutenticar={recargarTodo} />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 transition-colors mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al catálogo público
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            Panel de Administración
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Gestioná inventario, planillas y confirmación de pedidos.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={recargarTodo}
            disabled={recargando}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${recargando ? 'animate-spin' : ''}`}
            />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleCerrarSesion}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>

      {/* Notificaciones */}
      {mensajeExito && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs sm:text-sm flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{mensajeExito}</span>
          </div>
          <button
            type="button"
            onClick={() => setMensajeExito('')}
            aria-label="Cerrar notificación"
            className="text-teal-700 hover:text-teal-950 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mensajeError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{mensajeError}</span>
          </div>
          <button
            type="button"
            onClick={() => setMensajeError('')}
            aria-label="Cerrar alerta"
            className="text-rose-700 hover:text-rose-950 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pestañas */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setPestana('inventario')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            pestana === 'inventario'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Productos e Inventario</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[11px] tabular-nums ${
              pestana === 'inventario'
                ? 'bg-slate-700 text-slate-200'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {productos.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPestana('pedidos')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            pestana === 'pedidos'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Pedidos</span>
          {pendientesCount > 0 && (
            <span className="px-2 py-0.2 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 tabular-nums">
              {pendientesCount} {pendientesCount === 1 ? 'pendiente' : 'pendientes'}
            </span>
          )}
        </button>
      </div>

      {/* Contenido de pestaña activa */}
      {pestana === 'inventario' ? (
        <TabInventario
          productos={productos}
          alRecargar={recargarTodo}
          alExito={mostrarExito}
          alError={mostrarError}
        />
      ) : (
        <TabPedidos
          pedidos={pedidos}
          alRecargarTodo={recargarTodo}
          alExito={mostrarExito}
          alError={mostrarError}
        />
      )}
    </div>
  );
}
