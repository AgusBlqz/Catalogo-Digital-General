'use client';

// Modal de alta y edición completa: ID automático, precio "A consultar", stock opcional y subida de foto desde PC

import React, { useRef, useState } from 'react';
import { X, Save, AlertCircle, Upload } from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { controlaStock } from '@/src/lib/stock';
import {
  IMAGEN_PLACEHOLDER,
  esImagenUrlValida,
  normalizarCategoria,
  normalizarTextoBusqueda,
  sanearYTransformarImagenUrl,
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
  const inputArchivoRef = useRef<HTMLInputElement | null>(null);

  const categoriaInicial =
    productoInicial?.categoria ?? categoriasExistentes[0] ?? '';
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
    productoInicial ? String(productoInicial.precio) : ''
  );
  const [stockControlado, setStockControlado] = useState<boolean>(
    productoInicial ? controlaStock(productoInicial) : true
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
  const [subiendoImagen, setSubiendoImagen] = useState<boolean>(false);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleSubirImagenPc = async (
    e: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;

    setError('');
    setSubiendoImagen(true);

    try {
      const formData = new FormData();
      formData.append('archivo', archivo);

      const res = await fetch('/api/imagenes', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        exito?: boolean;
        imagenUrl?: string;
        mensaje?: string;
      };

      if (!res.ok || !data.exito || !data.imagenUrl) {
        setError(data.mensaje || 'No se pudo subir la imagen.');
        return;
      }

      setImagenUrl(data.imagenUrl);
    } catch {
      setError('Error de conexión al subir la imagen.');
    } finally {
      setSubiendoImagen(false);
    }
  };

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

    const precioLimpio = precio.trim();
    const precioNum = precioLimpio === '' ? 0 : Number(precioLimpio);
    if (!Number.isFinite(precioNum) || precioNum < 0) {
      setError(
        'El precio debe ser un número mayor o igual a 0 (dejalo vacío o en 0 para "A consultar").'
      );
      return;
    }

    let stockNum = 0;
    if (stockControlado) {
      const stockLimpio = stock.trim();
      const s = Number(stockLimpio);
      if (
        stockLimpio === '' ||
        !Number.isFinite(s) ||
        !Number.isInteger(s) ||
        s < 0
      ) {
        setError(
          'El stock debe ser un número entero mayor o igual a 0 cuando el control de stock está activado.'
        );
        return;
      }
      stockNum = s;
    } else if (stock.trim() !== '') {
      const s = Number(stock.trim());
      if (Number.isFinite(s) && Number.isInteger(s) && s >= 0) {
        stockNum = s;
      }
    }

    const imgLimpia = imagenUrl.trim();
    let imagenFinal = IMAGEN_PLACEHOLDER;
    if (imgLimpia) {
      if (!esImagenUrlValida(imgLimpia)) {
        setError(
          "La URL de imagen no es válida. Usá '/', 'http://', 'https://', un enlace de Google Drive, '=IMAGE(...)' o subí una foto desde tu PC."
        );
        return;
      }
      imagenFinal = sanearYTransformarImagenUrl(imgLimpia) ?? IMAGEN_PLACEHOLDER;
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
        stockControlado,
        disponible,
        destacado,
        descripcionCorta: descripcionCorta.trim(),
        descripcionLarga: descripcionLarga.trim() || descripcionCorta.trim(),
        imagenUrl: imagenFinal,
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
        className="fixed inset-0 bg-[#141619]/50 backdrop-blur-xs"
        onClick={alCerrar}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={esEdicion ? 'Modificar producto' : 'Cargar nuevo producto'}
        className="relative w-full max-w-2xl bg-white border border-[#E6E2D8] rounded-3xl shadow-2xl p-6 sm:p-7 z-10 max-h-[92vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between pb-3 border-b border-[#E6E2D8]">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141619]">
              {esEdicion ? 'Editar producto' : 'Nuevo producto'}
            </h2>
            <p className="text-xs text-[#5B6168] mt-0.5">
              {esEdicion
                ? `Identificador asignado: ${productoInicial?.id}`
                : 'El identificador único (prod-XXXX) se genera automáticamente al guardar.'}
            </p>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar modal"
            className="p-1.5 text-[#5B6168] hover:text-[#141619] rounded-full hover:bg-[#F8F7F4] cursor-pointer"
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
              <label className="block font-medium text-[#141619] mb-1">
                Nombre del producto *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Remera Algodón Negra"
                className="w-full px-3.5 py-2 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
              />
            </div>

            <div>
              <label className="block font-medium text-[#141619] mb-1">
                SKU / Código
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Ej: IND-REM-001"
                className="w-full px-3.5 py-2 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl font-mono text-xs text-[#141619] focus:outline-none focus:border-[#16424B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-[#141619] mb-1">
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
                  className="w-full px-3.5 py-2 border border-[#E6E2D8] rounded-xl bg-[#F8F7F4] text-[#141619] focus:outline-none focus:border-[#16424B]"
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
                  className={`w-full px-3.5 py-2 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B] ${
                    categoriasExistentes.length > 0 ? 'mt-2' : ''
                  }`}
                />
              )}
            </div>

            <div>
              <label className="block font-medium text-[#141619] mb-1">
                Subcategoría
              </label>
              <input
                type="text"
                value={subcategoria}
                onChange={(e) => setSubcategoria(e.target.value)}
                placeholder="Ej: Remeras"
                className="w-full px-3.5 py-2 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
              />
            </div>

            <div>
              <label className="block font-medium text-[#141619] mb-1">
                Marca
              </label>
              <input
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej: Urban Basics"
                className="w-full px-3.5 py-2 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
              />
            </div>
          </div>

          {/* Precio y Stock opcional */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#E6E2D8]">
            <div>
              <label className="block font-medium text-[#141619] mb-1">
                Precio ($)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                placeholder="Vacío o 0 = A consultar"
                className="w-full px-3.5 py-2 bg-white border border-[#E6E2D8] rounded-xl tabular-nums text-[#141619] focus:outline-none focus:border-[#16424B]"
              />
              <span className="block text-[11px] text-[#5B6168] mt-1">
                Si queda vacío o en 0, se mostrará como &ldquo;A consultar&rdquo;.
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-[#141619]">
                  Stock disponible {stockControlado ? '*' : ''}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs text-[#16424B] font-medium">
                  <input
                    type="checkbox"
                    checked={stockControlado}
                    onChange={(e) => setStockControlado(e.target.checked)}
                    className="w-4 h-4 rounded border-[#E6E2D8] accent-[#16424B]"
                  />
                  <span>Controlar stock</span>
                </label>
              </div>

              <input
                type="number"
                required={stockControlado}
                disabled={!stockControlado}
                min="0"
                step="1"
                value={stockControlado ? stock : ''}
                placeholder={stockControlado ? '0' : 'A pedido (sin límite estricto)'}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#E6E2D8] rounded-xl tabular-nums text-[#141619] focus:outline-none focus:border-[#16424B] disabled:bg-[#EFECE4] disabled:text-[#5B6168]"
              />
              <span className="block text-[11px] text-[#5B6168] mt-1">
                {stockControlado
                  ? 'Se descuenta al confirmar pedidos y marca Agotado al llegar a 0.'
                  : 'Disponible a pedido (hasta 99 u. por compra, no se agota).'}
              </span>
            </div>
          </div>

          {/* Imagen: subida desde PC o URL / Drive / =IMAGE */}
          <div className="space-y-2">
            <label className="block font-medium text-[#141619]">
              Imagen del producto (subí desde tu PC o pegá un enlace)
            </label>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-2xl border border-[#E6E2D8] bg-[#F8F7F4]">
              <div className="relative w-16 h-20 rounded-xl overflow-hidden bg-white border border-[#E6E2D8] shrink-0">
                <ImagenProducto
                  src={imagenUrl || IMAGEN_PLACEHOLDER}
                  alt="Vista previa"
                  sizes="64px"
                />
              </div>

              <div className="flex-1 w-full space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={inputArchivoRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg"
                    onChange={handleSubirImagenPc}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={subiendoImagen}
                    onClick={() => inputArchivoRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#16424B] hover:bg-[#0F3138] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {subiendoImagen ? 'Subiendo foto...' : 'Subir foto desde PC'}
                    </span>
                  </button>
                  <span className="text-[11px] text-[#5B6168]">
                    PNG, JPG, WEBP o SVG (máx. 5 MB)
                  </span>
                </div>

                <input
                  type="text"
                  value={imagenUrl}
                  onChange={(e) => setImagenUrl(e.target.value)}
                  placeholder="https://..., link de Google Drive o /api/imagenes/..."
                  className="w-full px-3 py-2 bg-white border border-[#E6E2D8] rounded-xl text-xs text-[#141619] focus:outline-none focus:border-[#16424B]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#141619] mb-1">
              Descripción corta
            </label>
            <textarea
              rows={2}
              value={descripcionCorta}
              onChange={(e) => setDescripcionCorta(e.target.value)}
              placeholder="Resumen breve para la tarjeta del catálogo..."
              className="w-full px-3.5 py-2 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
            />
          </div>

          <div>
            <label className="block font-medium text-[#141619] mb-1">
              Descripción completa
            </label>
            <textarea
              rows={3}
              value={descripcionLarga}
              onChange={(e) => setDescripcionLarga(e.target.value)}
              placeholder="Detalle extendido para el modal del producto..."
              className="w-full px-3.5 py-2 bg-[#F8F7F4] border border-[#E6E2D8] rounded-xl text-[#141619] focus:outline-none focus:border-[#16424B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#141619] font-medium">
              <input
                type="checkbox"
                checked={disponible}
                onChange={(e) => setDisponible(e.target.checked)}
                className="w-4 h-4 rounded border-[#E6E2D8] accent-[#16424B]"
              />
              <span>Visible en catálogo público</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer text-[#141619] font-medium">
              <input
                type="checkbox"
                checked={destacado}
                onChange={(e) => setDestacado(e.target.checked)}
                className="w-4 h-4 rounded border-[#E6E2D8] accent-[#16424B]"
              />
              <span>Destacado en portada</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E6E2D8]">
            <button
              type="button"
              onClick={alCerrar}
              className="px-4 py-2 rounded-full text-[#5B6168] hover:bg-[#EFECE4] font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando || subiendoImagen}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#16424B] hover:bg-[#0F3138] text-white font-medium transition-colors cursor-pointer disabled:opacity-50"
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
