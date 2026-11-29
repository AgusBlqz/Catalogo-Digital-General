'use client';

// Panel de Administración CRUD para Carga, Edición y Stock de Productos
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  RefreshCw,
  ArrowLeft,
  Check,
  AlertTriangle,
  FileSpreadsheet,
  Package,
} from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { formatearMoneda } from '@/src/lib/formato';

export default function AdminPage(): React.JSX.Element {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [productoEnEdicion, setProductoEnEdicion] = useState<Partial<Producto> | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [filtroTexto, setFiltroTexto] = useState<string>('');

  // Cargar productos desde la API
  const cargarProductos = async (): Promise<void> => {
    setCargando(true);
    try {
      const res = await fetch('/api/productos');
      const data = await res.json();
      if (data.exito && Array.isArray(data.productos)) {
        setProductos(data.productos);
      }
    } catch (e) {
      setError('Error al cargar productos: ' + String(e));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarProductos();
  }, []);

  const abrirModalNuevo = (): void => {
    setProductoEnEdicion({
      id: `prod-${Date.now()}`,
      nombre: '',
      categoria: 'General',
      subcategoria: '',
      marca: '',
      precio: 0,
      stock: 1,
      disponible: true,
      destacado: false,
      descripcionCorta: '',
      descripcionLarga: '',
      imagenUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
    });
    setModalAbierto(true);
  };

  const abrirModalEditar = (prod: Producto): void => {
    setProductoEnEdicion({ ...prod });
    setModalAbierto(true);
  };

  const cerrarModal = (): void => {
    setModalAbierto(false);
    setProductoEnEdicion(null);
  };

  const guardarProducto = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!productoEnEdicion || !productoEnEdicion.nombre?.trim()) {
      alert('El nombre del producto es obligatorio.');
      return;
    }

    const esEdicion = productos.some((p) => p.id === productoEnEdicion.id);
    const accion = esEdicion ? 'modificar' : 'crear';

    try {
      const res = await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion,
          producto: productoEnEdicion,
        }),
      });
      const data = await res.json();

      if (data.exito) {
        setMensajeExito(esEdicion ? 'Producto modificado con éxito' : 'Producto creado con éxito');
        setTimeout(() => setMensajeExito(''), 3000);
        cerrarModal();
        cargarProductos();
      } else {
        alert(data.mensaje || 'Error al guardar');
      }
    } catch (err) {
      alert('Error en el servidor: ' + String(err));
    }
  };

  const eliminarProducto = async (id: string, nombre: string): Promise<void> => {
    if (!confirm(`¿Estás seguro de que deseás eliminar "${nombre}"?`)) return;

    try {
      const res = await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'eliminar',
          producto: { id },
        }),
      });
      const data = await res.json();
      if (data.exito) {
        setMensajeExito('Producto eliminado correctamente');
        setTimeout(() => setMensajeExito(''), 3000);
        cargarProductos();
      }
    } catch (err) {
      alert('Error al eliminar: ' + String(err));
    }
  };

  const ajustarStockRapido = async (id: string, nuevoStock: number): Promise<void> => {
    const stockNormalizado = Math.max(0, nuevoStock);
    try {
      await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'actualizar_stock',
          producto: { id, stock: stockNormalizado },
        }),
      });
      setProductos((prev) =>
        prev.map((p) => (p.id === id ? { ...p, stock: stockNormalizado } : p))
      );
    } catch (err) {
      console.error('Error al actualizar stock rápido:', err);
    }
  };

  const productosFiltrados = productos.filter((p) =>
    p.nombre.toLowerCase().includes(filtroTexto.toLowerCase()) ||
    p.categoria.toLowerCase().includes(filtroTexto.toLowerCase()) ||
    (p.marca && p.marca.toLowerCase().includes(filtroTexto.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Barra superior de navegación */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al catálogo público
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Administración de Catálogo y Stock
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Cargá nuevos productos, modificá descripciones y ajustá las cantidades en inventario.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={cargarProductos}
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            title="Recargar catálogo"
          >
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={abrirModalNuevo}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>Cargar Nuevo Producto</span>
          </button>
        </div>
      </div>

      {/* Alerta de Éxito */}
      {mensajeExito && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <Check className="w-5 h-5 text-emerald-600" />
          <span>{mensajeExito}</span>
        </div>
      )}

      {/* Guía de integración con Google Sheets */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-md space-y-3">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
          <h3 className="text-base font-bold">Estructura de la Hoja de Google Sheets</h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-300">
          Para sincronizar tu catálogo con Google Sheets en vivo, podés crear una planilla con los siguientes encabezados en la Fila 1:
        </p>
        <div className="bg-slate-950 p-3 rounded-lg overflow-x-auto text-xs font-mono text-emerald-400 border border-slate-800 select-all">
          id, nombre, categoria, subcategoria, marca, precio, stock, disponible, destacado, descripcioncorta, imagenurl, sku
        </div>
        <p className="text-[11px] text-slate-400">
          Tip: En Google Sheets, andá a <b>Archivo &gt; Compartir &gt; Publicar en la web</b>, elegí formato <b>CSV</b> y pegá el link en tu variable de entorno <code>NEXT_PUBLIC_CATALOG_CSV_URL</code>.
        </p>
      </div>

      {/* Tabla de Productos */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Filtro rápido */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <input
            type="text"
            value={filtroTexto}
            onChange={(e) => setFiltroTexto(e.target.value)}
            placeholder="Filtrar por nombre, categoría o marca..."
            className="w-full sm:max-w-xs px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
          />
          <span className="text-xs text-slate-500 shrink-0">
            {productosFiltrados.length} productos listados
          </span>
        </div>

        {cargando ? (
          <div className="text-center py-12 text-slate-500">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-slate-400" />
            <p className="text-xs">Cargando inventario...</p>
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            <Package className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">No se encontraron productos</p>
            <p className="text-xs text-slate-400 mt-1">Cargá el primer artículo haciendo clic en &quot;Cargar Nuevo Producto&quot;.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Producto</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Precio</th>
                  <th className="py-3 px-4 text-center">Stock Actual</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productosFiltrados.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Foto y Nombre */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                          <Image
                            src={prod.imagenUrl}
                            alt={prod.nombre}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 line-clamp-1">{prod.nombre}</p>
                          {prod.marca && (
                            <p className="text-[11px] text-slate-500">{prod.marca}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Categoría */}
                    <td className="py-3 px-4">
                      <span className="inline-block bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-xs font-medium">
                        {prod.categoria}
                      </span>
                    </td>

                    {/* Precio */}
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {formatearMoneda(prod.precio)}
                    </td>

                    {/* Stock y ajuste rápido */}
                    <td className="py-3 px-4 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => ajustarStockRapido(prod.id, prod.stock - 1)}
                          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors"
                        >
                          -
                        </button>
                        <span className={`w-8 font-bold text-center ${prod.stock <= 0 ? 'text-red-600' : prod.stock <= 3 ? 'text-amber-600' : 'text-slate-800'}`}>
                          {prod.stock}
                        </span>
                        <button
                          type="button"
                          onClick={() => ajustarStockRapido(prod.id, prod.stock + 1)}
                          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors"
                        >
                          +
                        </button>
                      </div>
                    </td>

                    {/* Estado */}
                    <td className="py-3 px-4">
                      {prod.stock <= 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                          Agotado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Disponible
                        </span>
                      )}
                    </td>

                    {/* Acciones */}
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirModalEditar(prod)}
                          aria-label={`Editar ${prod.nombre}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarProducto(prod.id, prod.nombre)}
                          aria-label={`Eliminar ${prod.nombre}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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

      {/* Modal CRUD: Crear o Modificar Producto */}
      {modalAbierto && productoEnEdicion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={cerrarModal}
          />

          <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl p-6 sm:p-8 z-10 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {productos.some((p) => p.id === productoEnEdicion.id)
                  ? 'Modificar Producto'
                  : 'Cargar Nuevo Producto'}
              </h2>
              <button
                type="button"
                onClick={cerrarModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={guardarProducto} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nombre del Producto *
                </label>
                <input
                  type="text"
                  required
                  value={productoEnEdicion.nombre || ''}
                  onChange={(e) =>
                    setProductoEnEdicion({ ...productoEnEdicion, nombre: e.target.value })
                  }
                  placeholder="Ej: Remera Algodón Negra"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Categoría / Rubro *
                  </label>
                  <input
                    type="text"
                    required
                    value={productoEnEdicion.categoria || ''}
                    onChange={(e) =>
                      setProductoEnEdicion({ ...productoEnEdicion, categoria: e.target.value })
                    }
                    placeholder="Ej: Indumentaria, Tecnología"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Marca o Fabricante
                  </label>
                  <input
                    type="text"
                    value={productoEnEdicion.marca || ''}
                    onChange={(e) =>
                      setProductoEnEdicion({ ...productoEnEdicion, marca: e.target.value })
                    }
                    placeholder="Ej: Nike, Samsung"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Precio ($) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={productoEnEdicion.precio ?? ''}
                    onChange={(e) =>
                      setProductoEnEdicion({
                        ...productoEnEdicion,
                        precio: parseFloat(e.target.value) || 0,
                      })
                    }
                    placeholder="25000"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Stock Disponible *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={productoEnEdicion.stock ?? ''}
                    onChange={(e) =>
                      setProductoEnEdicion({
                        ...productoEnEdicion,
                        stock: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    placeholder="10"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  URL de Imagen (Web o Unsplash)
                </label>
                <input
                  type="url"
                  value={productoEnEdicion.imagenUrl || ''}
                  onChange={(e) =>
                    setProductoEnEdicion({ ...productoEnEdicion, imagenUrl: e.target.value })
                  }
                  placeholder="https://ejemplo.com/foto.jpg"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Descripción Corta
                </label>
                <textarea
                  rows={2}
                  value={productoEnEdicion.descripcionCorta || ''}
                  onChange={(e) =>
                    setProductoEnEdicion({ ...productoEnEdicion, descripcionCorta: e.target.value })
                  }
                  placeholder="Resumen para la tarjeta..."
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="destacadoCheck"
                  checked={productoEnEdicion.destacado ?? false}
                  onChange={(e) =>
                    setProductoEnEdicion({ ...productoEnEdicion, destacado: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-slate-900 border-slate-300"
                />
                <label htmlFor="destacadoCheck" className="text-slate-700 font-medium cursor-pointer">
                  Producto Destacado en vitrina
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 font-semibold transition-all shadow-xs cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Guardar Producto</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
