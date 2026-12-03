'use client';

// Tarjeta de producto para el catálogo multirubro
import React, { useState } from 'react';
import { ShoppingBag, Eye, Check, AlertCircle } from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { formatearMoneda } from '@/src/lib/formato';
import { useCart } from '@/src/context/CartContext';
import ImagenProducto from '@/src/components/ui/ImagenProducto';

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

  const itemEnCarrito = items.find((i) => i.producto.id === producto.id);
  const cantidadEnCarrito = itemEnCarrito ? itemEnCarrito.cantidad : 0;
  const sinStock = producto.stock <= 0 || !producto.disponible;
  const limiteAlcanzado = !sinStock && cantidadEnCarrito >= producto.stock;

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
      className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 cursor-pointer"
    >
      <div>
        {/* Imagen con insignias de categoría y stock */}
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-100 border border-slate-100">
          <ImagenProducto
            src={producto.imagenUrl}
            alt={producto.nombre}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-103"
          />

          <span className="absolute top-2.5 left-2.5 rounded-full bg-slate-900/85 backdrop-blur-xs px-2.5 py-1 text-[11px] font-medium text-white">
            {producto.categoria}
          </span>

          <div className="absolute bottom-2.5 left-2.5">
            {sinStock ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 text-[11px] font-semibold border border-rose-200">
                <AlertCircle className="w-3 h-3" /> Agotado
              </span>
            ) : producto.stock <= 3 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[11px] font-semibold border border-amber-200 tabular-nums">
                Últimas {producto.stock} u.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 text-teal-800 px-2.5 py-0.5 text-[11px] font-medium border border-teal-200 tabular-nums">
                Stock: {producto.stock}
              </span>
            )}
          </div>
        </div>

        {/* Información del Producto */}
        <div className="mt-3 space-y-1">
          {producto.marca && (
            <p className="text-[11px] font-semibold text-slate-500">
              {producto.marca}
            </p>
          )}

          <h3 className="text-sm sm:text-base font-semibold text-slate-900 line-clamp-2 leading-snug group-hover:text-teal-800 transition-colors">
            {producto.nombre}
          </h3>

          <p className="text-xs text-slate-500 line-clamp-2 pt-0.5">
            {producto.descripcionCorta}
          </p>
        </div>
      </div>

      {/* Precio y Acciones */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <div>
          <span className="text-[11px] text-slate-400 block leading-none mb-0.5">
            Precio
          </span>
          <span className="text-base sm:text-lg font-bold text-slate-950 tabular-nums">
            {formatearMoneda(producto.precio)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              alAbrirDetalle(producto);
            }}
            aria-label={`Ver detalles de ${producto.nombre}`}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={sinStock || limiteAlcanzado}
            onClick={handleAgregar}
            title={
              sinStock
                ? 'Producto agotado'
                : limiteAlcanzado
                ? 'Ya tenés todo el stock en tu pedido'
                : 'Agregar al pedido'
            }
            aria-label={`Agregar ${producto.nombre} al pedido`}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              sinStock || limiteAlcanzado
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : agregadoReciente
                ? 'bg-teal-700 text-white cursor-pointer'
                : 'bg-slate-900 hover:bg-slate-800 text-white active:scale-95 shadow-xs cursor-pointer'
            }`}
          >
            {agregadoReciente ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Listo</span>
              </>
            ) : limiteAlcanzado ? (
              <span>Máximo</span>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{sinStock ? 'Agotado' : 'Agregar'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
