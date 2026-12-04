'use client';

// Explorador interactivo del catálogo: filtros combinados, ordenamiento con "A consultar" al final y reconciliación

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  X,
  SlidersHorizontal,
  PackageOpen,
  Info,
} from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import SelectorCategorias from '@/src/components/catalog/SelectorCategorias';
import TarjetaProducto from '@/src/components/catalog/TarjetaProducto';
import ModalDetalleProducto from '@/src/components/catalog/ModalDetalleProducto';
import { estaAgotado } from '@/src/lib/stock';
import {
  extraerCategorias,
  normalizarTextoBusqueda,
} from '@/src/lib/validacion';
import { useCart } from '@/src/context/CartContext';

interface CatalogoExploradorProps {
  productosIniciales: Producto[];
  productoExterno?: Producto | null;
  alLimpiarProductoExterno?: () => void;
}

type TipoOrden = 'destacados' | 'precio-asc' | 'precio-desc' | 'nombre-asc';

export default function CatalogoExplorador({
  productosIniciales,
  productoExterno,
  alLimpiarProductoExterno,
}: CatalogoExploradorProps): React.JSX.Element {
  const {
    reconciliarConCatalogo,
    avisoReconciliacion,
    limpiarAvisoReconciliacion,
  } = useCart();

  const [busqueda, setBusqueda] = useState<string>('');
  const [categoriaActiva, setCategoriaActiva] = useState<string>('todas');
  const [soloDisponiblesCompra, setSoloDisponiblesCompra] =
    useState<boolean>(false);
  const [orden, setOrden] = useState<TipoOrden>('destacados');
  const [productoSeleccionado, setProductoSeleccionado] =
    useState<Producto | null>(null);

  // Solo productos habilitados para la venta pública (disponible === true)
  const productosActivos = useMemo(
    () => productosIniciales.filter((p) => p.disponible === true),
    [productosIniciales]
  );

  // Sincroniza carrito persistido en localStorage contra datos vigentes del servidor
  useEffect(() => {
    reconciliarConCatalogo(productosActivos);
  }, [productosActivos, reconciliarConCatalogo]);

  const categorias = useMemo(
    () => extraerCategorias(productosActivos),
    [productosActivos]
  );

  const conteoPorCategoria = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const p of productosActivos) {
      const clave = normalizarTextoBusqueda(p.categoria || '');
      if (clave) {
        mapa[clave] = (mapa[clave] || 0) + 1;
      }
    }
    return mapa;
  }, [productosActivos]);

  const productosFiltrados = useMemo(() => {
    let lista = [...productosActivos];

    if (categoriaActiva !== 'todas') {
      const claveActiva = normalizarTextoBusqueda(categoriaActiva);
      lista = lista.filter(
        (p) => normalizarTextoBusqueda(p.categoria) === claveActiva
      );
    }

    if (soloDisponiblesCompra) {
      // Incluye productos con stock controlado (> 0) y productos disponibles a pedido
      lista = lista.filter((p) => !estaAgotado(p));
    }

    if (busqueda.trim()) {
      const q = normalizarTextoBusqueda(busqueda);
      lista = lista.filter((p) => {
        const campos = [
          p.nombre,
          p.categoria,
          p.subcategoria ?? '',
          p.marca ?? '',
          p.descripcionCorta,
          p.sku ?? '',
        ];
        return campos.some((c) => normalizarTextoBusqueda(c).includes(q));
      });
    }

    lista.sort((a, b) => {
      switch (orden) {
        case 'destacados':
          return Number(b.destacado === true) - Number(a.destacado === true);
        case 'precio-asc': {
          const aConsultar = !Number.isFinite(a.precio) || a.precio <= 0;
          const bConsultar = !Number.isFinite(b.precio) || b.precio <= 0;
          if (aConsultar !== bConsultar) return aConsultar ? 1 : -1;
          return a.precio - b.precio;
        }
        case 'precio-desc':
          return b.precio - a.precio;
        case 'nombre-asc':
          return a.nombre.localeCompare(b.nombre, 'es');
        default:
          return 0;
      }
    });

    return lista;
  }, [productosActivos, categoriaActiva, soloDisponiblesCompra, busqueda, orden]);

  const productoModal = productoSeleccionado ?? productoExterno ?? null;

  const cerrarModal = (): void => {
    setProductoSeleccionado(null);
    alLimpiarProductoExterno?.();
  };

  return (
    <div className="w-full space-y-7">
      {avisoReconciliacion && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl border border-[#E6E2D8] bg-[#FBF6F0] px-4 py-3 text-xs sm:text-sm text-[#141619]"
        >
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#B46927] shrink-0 mt-0.5" />
            <span>{avisoReconciliacion}</span>
          </div>
          <button
            type="button"
            onClick={limpiarAvisoReconciliacion}
            aria-label="Cerrar aviso"
            className="text-[#5B6168] hover:text-[#141619] p-1 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Barra editorial de búsqueda, disponibilidad, orden y categorías */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6E2D8] space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5B6168]" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, categoría, marca o SKU..."
              className="w-full pl-10 pr-9 py-2.5 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-sm text-[#141619] placeholder:text-[#5B6168] focus:outline-none focus:border-[#16424B] transition-colors"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5B6168] hover:text-[#141619] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm text-[#5B6168]">
              <input
                type="checkbox"
                checked={soloDisponiblesCompra}
                onChange={(e) => setSoloDisponiblesCompra(e.target.checked)}
                className="w-4 h-4 rounded text-[#16424B] border-[#E6E2D8] accent-[#16424B]"
              />
              <span>Solo disponibles</span>
            </label>

            <div className="flex items-center gap-1.5 bg-[#F8F7F4] border border-[#E6E2D8] px-3 py-2 rounded-xl">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#5B6168]" />
              <select
                value={orden}
                onChange={(e) => setOrden(e.target.value as TipoOrden)}
                aria-label="Ordenar productos"
                className="bg-transparent text-xs sm:text-sm font-medium text-[#141619] focus:outline-none cursor-pointer"
              >
                <option value="destacados">Destacados</option>
                <option value="precio-asc">Menor precio</option>
                <option value="precio-desc">Mayor precio</option>
                <option value="nombre-asc">Nombre (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        <SelectorCategorias
          categorias={categorias}
          categoriaSeleccionada={categoriaActiva}
          alSeleccionarCategoria={setCategoriaActiva}
          conteoPorCategoria={conteoPorCategoria}
          totalProductos={productosActivos.length}
        />
      </div>

      {/* Grilla 4:5 */}
      {productosFiltrados.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E6E2D8] p-8">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F8F7F4] border border-[#E6E2D8] flex items-center justify-center text-[#5B6168] mb-3">
            <PackageOpen className="w-6 h-6" />
          </div>
          <h3 className="font-display text-lg font-semibold text-[#141619]">
            No encontramos productos con esos filtros
          </h3>
          <p className="text-xs sm:text-sm text-[#5B6168] mt-1 max-w-sm mx-auto">
            Probá cambiando el texto de búsqueda, quitando filtros o eligiendo otra categoría.
          </p>
          {(busqueda || categoriaActiva !== 'todas' || soloDisponiblesCompra) && (
            <button
              type="button"
              onClick={() => {
                setBusqueda('');
                setCategoriaActiva('todas');
                setSoloDisponiblesCompra(false);
              }}
              className="mt-5 px-5 py-2 text-xs font-medium text-white bg-[#16424B] rounded-full hover:bg-[#0F3138] transition-colors cursor-pointer"
            >
              Restablecer filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {productosFiltrados.map((producto) => (
            <TarjetaProducto
              key={producto.id}
              producto={producto}
              alAbrirDetalle={(prod) => {
                alLimpiarProductoExterno?.();
                setProductoSeleccionado(prod);
              }}
            />
          ))}
        </div>
      )}

      <ModalDetalleProducto
        key={productoModal?.id ?? 'sin-seleccion'}
        producto={productoModal}
        alCerrar={cerrarModal}
      />
    </div>
  );
}
