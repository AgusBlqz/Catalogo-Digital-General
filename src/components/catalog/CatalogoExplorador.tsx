'use client';

// Explorador interactivo del catálogo: filtros combinados, búsqueda y orden
import React, { useState, useMemo } from 'react';
import { Search, X, SlidersHorizontal, PackageOpen } from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import SelectorCategorias from '@/src/components/catalog/SelectorCategorias';
import TarjetaProducto from '@/src/components/catalog/TarjetaProducto';
import ModalDetalleProducto from '@/src/components/catalog/ModalDetalleProducto';
import { extraerCategorias } from '@/src/services/productos';
import { estaAgotado } from '@/src/lib/stock';

interface CatalogoExploradorProps {
  productosIniciales: Producto[];
}

type TipoOrden = 'destacados' | 'precio-asc' | 'precio-desc' | 'nombre-asc';

export default function CatalogoExplorador({
  productosIniciales,
}: CatalogoExploradorProps): React.JSX.Element {
  const [busqueda, setBusqueda] = useState<string>('');
  const [categoriaActiva, setCategoriaActiva] = useState<string>('todas');
  const [soloConStock, setSoloConStock] = useState<boolean>(false);
  const [orden, setOrden] = useState<TipoOrden>('destacados');
  const [productoSeleccionado, setProductoSeleccionado] = useState<Producto | null>(null);

  // Lista de categorías únicas
  const categorias = useMemo(() => {
    return extraerCategorias(productosIniciales);
  }, [productosIniciales]);

  // Conteo de productos por categoría
  const conteoPorCategoria = useMemo(() => {
    const mapa: Record<string, number> = {};
    productosIniciales.forEach((p) => {
      const cat = p.categoria.trim();
      mapa[cat] = (mapa[cat] || 0) + 1;
    });
    return mapa;
  }, [productosIniciales]);

  // Filtrado y ordenamiento de productos
  const productosFiltrados = useMemo(() => {
    let lista = [...productosIniciales];

    // Filtro por categoría
    if (categoriaActiva !== 'todas') {
      lista = lista.filter(
        (p) => p.categoria.toLowerCase() === categoriaActiva.toLowerCase()
      );
    }

    // Filtro solo con stock
    if (soloConStock) {
      lista = lista.filter((p) => !estaAgotado(p));
    }

    // Búsqueda por texto (nombre, marca, descripción, categoría)
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase().trim();
      lista = lista.filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.categoria.toLowerCase().includes(q) ||
          (p.marca && p.marca.toLowerCase().includes(q)) ||
          p.descripcionCorta.toLowerCase().includes(q)
      );
    }

    // Ordenamiento
    lista.sort((a, b) => {
      switch (orden) {
        case 'destacados':
          return Number(b.destacado === true) - Number(a.destacado === true);
        case 'precio-asc':
          // Los productos "A consultar" (precio 0) quedan al final
          return (a.precio > 0 ? a.precio : Infinity) - (b.precio > 0 ? b.precio : Infinity) || 0;
        case 'precio-desc':
          return b.precio - a.precio;
        case 'nombre-asc':
          return a.nombre.localeCompare(b.nombre);
        default:
          return 0;
      }
    });

    return lista;
  }, [productosIniciales, categoriaActiva, soloConStock, busqueda, orden]);

  return (
    <div className="w-full space-y-6">
      {/* Barra superior de herramientas: Búsqueda y Filtros */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          {/* Buscador */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por producto, marca o rubro..."
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-slate-800 transition-colors"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Selector de Orden y Checkbox de Stock */}
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm text-slate-600">
              <input
                type="checkbox"
                checked={soloConStock}
                onChange={(e) => setSoloConStock(e.target.checked)}
                className="w-4 h-4 rounded text-slate-900 border-slate-300 focus:ring-slate-900"
              />
              <span>Solo con stock</span>
            </label>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={orden}
                onChange={(e) => setOrden(e.target.value as TipoOrden)}
                className="bg-transparent text-xs sm:text-sm font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="destacados">Destacados</option>
                <option value="precio-asc">Menor precio</option>
                <option value="precio-desc">Mayor precio</option>
                <option value="nombre-asc">Nombre (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Selector de Categorías (Píldoras) */}
        <SelectorCategorias
          categorias={categorias}
          categoriaSeleccionada={categoriaActiva}
          alSeleccionarCategoria={setCategoriaActiva}
          conteoPorCategoria={conteoPorCategoria}
          totalProductos={productosIniciales.length}
        />
      </div>

      {/* Resultados de la búsqueda */}
      {productosFiltrados.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200/80 p-8">
          <div className="w-14 h-14 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <PackageOpen className="w-7 h-7" />
          </div>
          <h3 className="text-base font-semibold text-slate-800">No encontramos productos</h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            Probá cambiando la búsqueda, quitando filtros o seleccionando otra categoría.
          </p>
          {(busqueda || categoriaActiva !== 'todas' || soloConStock) && (
            <button
              type="button"
              onClick={() => {
                setBusqueda('');
                setCategoriaActiva('todas');
                setSoloConStock(false);
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Restablecer filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
          {productosFiltrados.map((producto) => (
            <TarjetaProducto
              key={producto.id}
              producto={producto}
              alAbrirDetalle={setProductoSeleccionado}
            />
          ))}
        </div>
      )}

      {/* Modal de Detalle */}
      <ModalDetalleProducto
        key={productoSeleccionado?.id ?? 'sin-seleccion'}
        producto={productoSeleccionado}
        alCerrar={() => setProductoSeleccionado(null)}
      />
    </div>
  );
}
