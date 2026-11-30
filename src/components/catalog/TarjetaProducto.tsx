'use client';

// Tarjeta de producto versátil para el catálogo multirubro
import React, { useState } from 'react';
import Image from 'next/image';
import { ShoppingBag, Eye, Check, AlertCircle } from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { formatearPrecioReferencia } from '@/src/lib/formato';
import { estaAgotado, maximoUnidades, controlaStock } from '@/src/lib/stock';
import { useCart } from '@/src/context/CartContext';

interface TarjetaProductoProps {
  producto: Producto;
  alAbrirDetalle: (producto: Producto) => void;
}

export default function TarjetaProducto({
  producto,
  alAbrirDetalle,
}: TarjetaProductoProps): React.JSX.Element {
  const { agregarProducto, items } = useCart();
  const [agregadoReciente, setAgregadoReciente] = useState<boolean>(false);
  const [errorImagen, setErrorImagen] = useState<boolean>(false);

  // Cantidad de este producto actualmente en el carrito
  const itemEnCarrito = items.find((i) => i.producto.id === producto.id);
  const cantidadEnCarrito = itemEnCarrito ? itemEnCarrito.cantidad : 0;
  const sinStock = estaAgotado(producto);
  const limiteAlcanzado = cantidadEnCarrito >= maximoUnidades(producto);

  const handleAgregar = (e: React.MouseEvent): void => {
    e.stopPropagation();
    if (sinStock || limiteAlcanzado) return;

    const res = agregarProducto(producto, 1);
    if (res.exito) {
      setAgregadoReciente(true);
      setTimeout(() => setAgregadoReciente(false), 1400);
    }
  };

  return (
    <article
      onClick={() => alAbrirDetalle(producto)}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 cursor-pointer"
    >
      <div>
        {/* Contenedor de Imagen con Insignias */}
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
          <Image
            src={errorImagen || !producto.imagenUrl ? '/placeholder-producto.svg' : producto.imagenUrl}
            alt={producto.nombre}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-103"
            onError={() => setErrorImagen(true)}
          />

          {/* Insignia de Categoría */}
          <span className="absolute top-2.5 left-2.5 rounded-full bg-slate-900/80 backdrop-blur-xs px-2.5 py-1 text-[10px] font-medium tracking-wide text-white uppercase">
            {producto.categoria}
          </span>

          {/* Insignia de Stock */}
          <div className="absolute bottom-2.5 left-2.5">
            {sinStock ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 text-red-700 px-2.5 py-0.5 text-[11px] font-semibold border border-red-200">
                <AlertCircle className="w-3 h-3" /> Agotado
              </span>
            ) : !controlaStock(producto) ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 text-slate-600 px-2 py-0.5 text-[11px] font-medium border border-slate-200">
                Consultar stock
              </span>
            ) : producto.stock <= 3 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[11px] font-semibold border border-amber-200">
                ¡Últimas {producto.stock}u!
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[11px] font-medium border border-emerald-200/60">
                Stock: {producto.stock}
              </span>
            )}
          </div>
        </div>

        {/* Información del Producto */}
        <div className="mt-3 space-y-1">
          {producto.marca && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {producto.marca}
            </p>
          )}

          <h3 className="text-sm sm:text-base font-semibold text-slate-900 line-clamp-2 leading-snug group-hover:text-slate-700">
            {producto.nombre}
          </h3>

          <p className="text-xs text-slate-500 line-clamp-2 pt-0.5">
            {producto.descripcionCorta}
          </p>
        </div>
      </div>

      {/* Precio y Botón de Acción */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <div>
          <span className="text-[11px] text-slate-400 block leading-none">Precio ref.</span>
          <span className={`text-base sm:text-lg font-bold ${producto.precio > 0 ? 'text-slate-950' : 'text-amber-700'}`}>
            {formatearPrecioReferencia(producto.precio)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Botón Ver Detalle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              alAbrirDetalle(producto);
            }}
            aria-label={`Ver detalles de ${producto.nombre}`}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* Botón Agregar al Carrito */}
          <button
            type="button"
            disabled={sinStock || limiteAlcanzado}
            onClick={handleAgregar}
            aria-label={`Agregar ${producto.nombre} a la consulta`}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              sinStock || limiteAlcanzado
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : agregadoReciente
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-white active:scale-95 shadow-xs'
            }`}
          >
            {agregadoReciente ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Listo</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Agregar</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
