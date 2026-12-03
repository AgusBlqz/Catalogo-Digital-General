'use client';

// Modal de alta y edición completa de producto con selector o creación de categoría

import React, { useState } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import {
  IMAGEN_PLACEHOLDER,
  esImagenUrlValida,
  normalizarCategoria,
  normalizarTextoBusqueda,
} from '@/src/lib/validacion';
import ImagenProducto from '@/src/components/ui/ImagenProducto';

interface ModalProductoAdminProps {
  productoInicial: Producto | null;
  categoriasExistentes: string[];
  alCerrar: () => void;
  alGuardar: (
    datos: Partial<Producto>,
    esEdicion: boolean
  ) => Promise<{ ok: boolean; mensaje?: string }>;
}

const OPCION_NUEVA_CATEGORIA = '__nueva__';

export default function ModalProductoAdmin({
  productoInicial,
  categoriasExistentes,
  alCerrar,
  alGuardar,
}: ModalProductoAdminProps): React.JSX.Element {
  const esEdicion = Boolean(productoInicial);

  const categoriaInicial = productoInicial?.categoria ?? categoriasExistentes[0] ?? '';
  const categoriaExiste = categoriasExistentes.some(
    (c) => normalizarTextoBusqueda(c) === normalizarTextoBusqueda(categoriaInicial)
  );

  const [nombre, setNombre] = useState<string>(productoInicial?.nombre ?? '');
  const [modoNuevaCategoria, setModoNuevaCategoria] = useState<boolean>(
    !categoriaExiste || categoriasExistentes.length === 0
  );
  const [categoriaSelect, setCategoriaSelect] = useState<string>(
    categoriaExiste ? categoriaInicial : OPCION_NUEVA_CATEGORIA
  );
  const [categoriaNueva, setCategoriaNueva] = useState<string>(
    categoriaExiste ? '' : categoriaInicial
  );
  const [subcategoria, setSubcategoria] = useState<string>(
    productoInicial?.subcategoria ?? ''
  );
  const [marca, setMarca] = useState<string>(productoInicial?.marca ?? '');
  const [sku, setSku] = useState<string>(productoInicial?.sku ?? '');
  const [precio, setPrecio] = useState<string>(
    productoInicial ? String(productoInicial.precio) : '0'
  );
  const [stock, setStock] = useState<string>(
    productoInicial ? String(productoInicial.stock) : '0'
  );
  const [disponible, setDisponible] = useState<boolean>(
    productoInicial ? productoInicial.disponible : true
  );
  const [destacado, setDestacado] = useState<boolean>(
    productoInicial ? Boolean(productoInicial.destacado) : false
  );
  const [descripcionCorta, setDescripcionCorta] = useState<string>(
    productoInicial?.descripcionCorta ?? ''
  );
  const [descripcionLarga, setDescripcionLarga] = useState<string>(
    productoInicial?.descripcionLarga ?? ''
  );
  const [imagenUrl, setImagenUrl] = useState<string>(
    productoInicial?.imagenUrl ?? ''
  );
  const [guardando, setGuardando] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');

    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      setError('El nombre del producto es obligatorio.');
      return;
    }

    const categoriaFinal = normalizarCategoria(
      modoNuevaCategoria ? categoriaNueva : categoriaSelect
    );
    if (!categoriaFinal) {
      setError('Indicá una categoría o rubro para el producto.');
      return;
    }

    const precioNum = Number(precio);
    if (!Number.isFinite(precioNum) || precioNum < 0) {
      setError('El precio debe ser un número mayor o igual a 0.');
      return;
    }

    const stockNum = Number(stock);
    if (!Number.isFinite(stockNum) || !Number.isInteger(stockNum) || stockNum < 0) {
      setError('El stock debe ser un número entero mayor o igual a 0.');
      return;
    }

    const imgLimpia = imagenUrl.trim();
    if (imgLimpia && !esImagenUrlValida(imgLimpia)) {
      setError(
        "La URL de imagen debe comenzar con '/', 'http://' o 'https://' (sin espacios ni esquemas inválidos)."
      );
      return;
    }

    setGuardando(true);
    try {
      const payload: Partial<Producto> = {
        ...(productoInicial ? { id: productoInicial.id } : {}),
        nombre: nombreLimpio,
        categoria: categoriaFinal,
        subcategoria: subcategoria.trim() || undefined,
        marca: marca.trim() || undefined,
        sku: sku.trim() || undefined,
        precio: precioNum,
        stock: stockNum,
        disponible,
        destacado,
        descripcionCorta: descripcionCorta.trim(),
        descripcionLarga: descripcionLarga.trim() || descripcionCorta.trim(),
        imagenUrl: imgLimpia || IMAGEN_PLACEHOLDER,
      };

      const res = await alGuardar(payload, esEdicion);
      if (!res.ok) {
        setError(res.mensaje || 'No se pudo guardar el producto.');
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={alCerrar}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={esEdicion ? 'Modificar producto' : 'Cargar nuevo producto'}
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl p-6 sm:p-7 z-10 max-h-[92vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-lg sm:text-xl font-bold text-slate-950">
            {esEdicion ? 'Editar producto' : 'Nuevo producto'}
          </h2>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Nombre del producto *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Remera Algodón Negra"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                SKU / Código
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Ej: IND-REM-001"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Categoría / Rubro *
              </label>
              {categoriasExistentes.length > 0 && (
                <select
                  value={modoNuevaCategoria ? OPCION_NUEVA_CATEGORIA : categoriaSelect}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === OPCION_NUEVA_CATEGORIA) {
                      setModoNuevaCategoria(true);
                      setCategoriaSelect(OPCION_NUEVA_CATEGORIA);
                    } else {
                      setModoNuevaCategoria(false);
                      setCategoriaSelect(val);
                    }
                  }}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-slate-800"
                >
                  {categoriasExistentes.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value={OPCION_NUEVA_CATEGORIA}>
                    + Nueva categoría...
                  </option>
                </select>
              )}

              {modoNuevaCategoria && (
                <input
                  type="text"
                  required
                  value={categoriaNueva}
                  onChange={(e) => setCategoriaNueva(e.target.value)}
                  placeholder="Nombre de la nueva categoría"
                  className={`w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800 ${
                    categoriasExistentes.length > 0 ? 'mt-2' : ''
                  }`}
                />
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Subcategoría
              </label>
              <input
                type="text"
                value={subcategoria}
                onChange={(e) => setSubcategoria(e.target.value)}
                placeholder="Ej: Remeras"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Marca
              </label>
              <input
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej: Urban Basics"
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
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:border-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Stock disponible *
              </label>
              <input
                type="number"
                required
                min="0"
                step="1"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:border-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              URL de imagen (opcional; usa respaldo genérico si queda vacía)
            </label>
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                <ImagenProducto
                  src={imagenUrl || IMAGEN_PLACEHOLDER}
                  alt="Vista previa"
                  sizes="48px"
                />
              </div>
              <input
                type="text"
                value={imagenUrl}
                onChange={(e) => setImagenUrl(e.target.value)}
                placeholder="https://... o /placeholder-producto.svg"
                className="flex-1 px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Descripción corta
            </label>
            <textarea
              rows={2}
              value={descripcionCorta}
              onChange={(e) => setDescripcionCorta(e.target.value)}
              placeholder="Resumen breve para la tarjeta del catálogo..."
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Descripción completa
            </label>
            <textarea
              rows={3}
              value={descripcionLarga}
              onChange={(e) => setDescripcionLarga(e.target.value)}
              placeholder="Detalle extendido para el modal del producto..."
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={disponible}
                onChange={(e) => setDisponible(e.target.checked)}
                className="w-4 h-4 rounded text-slate-900 border-slate-300"
              />
              <span>Visible en catálogo público (disponible)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={destacado}
                onChange={(e) => setDestacado(e.target.checked)}
                className="w-4 h-4 rounded text-slate-900 border-slate-300"
              />
              <span>Producto destacado</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={alCerrar}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{guardando ? 'Guardando...' : 'Guardar producto'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
