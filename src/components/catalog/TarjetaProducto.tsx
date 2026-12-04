'use client';

// Tarjeta editorial 4:5 centrada en la foto, con soporte "A consultar" y "A pedido"

import React, { useState } from 'react';
import { ShoppingBag, Check } from 'lucide-react';
import type { Producto } from '@/src/types/producto';
import { formatearMoneda } from '@/src/lib/formato';
import {
  controlaStock,
  estaAgotado,
  maximoUnidades,
} from '@/src/lib/stock';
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
  const conControl = controlaStock(producto);
  const agotado = !producto.disponible || estaAgotado(producto);
  const limiteAlcanzado =
    !agotado && cantidadEnCarrito >= maximoUnidades(producto);
  const esPrecioAConsultar = producto.precio <= 0;

  const handleAgregar = (e: React.MouseEvent): void => {
    e.stopPropagation();
    if (agotado || limiteAlcanzado) return;

    const res = agregarProducto(producto, 1);
    if (res.exito) {
      setAgregadoReciente(true);
      setTimeout(() => setAgregadoReciente(false), 1400);
    }
  };

  return (
    <article
      onClick={() => alAbrirDetalle(producto)}
      className="group flex flex-col justify-between rounded-2xl border border-[#E6E2D8] bg-white p-3.5 transition-colors duration-200 hover:border-[#16424B]/45 cursor-pointer"
    >
      <div>
        {/* Fotografía 4:5 limpia sin sobrecarga visual */}
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#EFECE4]">
          <ImagenProducto
            src={producto.imagenUrl}
            alt={producto.nombre}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />

          {agotado ? (
            <span className="absolute top-3 left-3 rounded-full bg-white/95 border border-[#E6E2D8] px-2.5 py-1 text-[11px] font-medium text-[#141619]">
              Agotado
            </span>
          ) : !conControl ? (
            <span className="absolute top-3 left-3 rounded-full bg-[#FBF6F0]/95 border border-[#E6E2D8] px-2.5 py-1 text-[11px] font-medium text-[#B46927]">
              A pedido
            </span>
          ) : null}
        </div>

        {/* Datos esenciales */}
        <div className="mt-3.5 space-y-1 px-0.5">
          <p className="text-xs text-[#5B6168] truncate">
            {producto.categoria}
            {producto.marca ? ` — ${producto.marca}` : ''}
          </p>

          <h3 className="text-sm sm:text-base font-medium text-[#141619] line-clamp-2 leading-snug group-hover:text-[#16424B] transition-colors">
            {producto.nombre}
          </h3>

          {producto.descripcionCorta && (
            <p className="text-xs text-[#5B6168] line-clamp-2 pt-0.5 leading-relaxed">
              {producto.descripcionCorta}
            </p>
          )}
        </div>
      </div>

      {/* Precio y acción */}
      <div className="mt-4 pt-3 border-t border-[#E6E2D8] flex items-center justify-between gap-2 px-0.5">
        <span
          className={`text-sm sm:text-base font-semibold tabular-nums ${
            esPrecioAConsultar ? 'text-[#16424B]' : 'text-[#141619]'
          }`}
        >
          {formatearMoneda(producto.precio)}
        </span>

        <button
          type="button"
          disabled={agotado || limiteAlcanzado}
          onClick={handleAgregar}
          title={
            agotado
              ? 'Producto agotado'
              : limiteAlcanzado
              ? 'Alcanzaste el máximo disponible para tu pedido'
              : 'Agregar al pedido'
          }
          aria-label={`Agregar ${producto.nombre} al pedido`}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-colors ${
            agotado || limiteAlcanzado
              ? 'bg-[#EFECE4] text-[#5B6168] cursor-not-allowed'
              : agregadoReciente
              ? 'bg-[#0F3138] text-white cursor-pointer'
              : 'bg-[#16424B] hover:bg-[#0F3138] text-white cursor-pointer'
          }`}
        >
          {agregadoReciente ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Listo</span>
            </>
          ) : limiteAlcanzado ? (
            <span>Máximo</span>
          ) : agotado ? (
            <span>Agotado</span>
          ) : (
            <>
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Agregar</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
