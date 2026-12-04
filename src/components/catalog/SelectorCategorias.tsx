'use client';

// Selector dinámico de categorías en formato de píldoras responsivas

import React from 'react';
import { normalizarTextoBusqueda } from '@/src/lib/validacion';

interface SelectorCategoriasProps {
  categorias: string[];
  categoriaSeleccionada: string;
  alSeleccionarCategoria: (categoria: string) => void;
  conteoPorCategoria: Record<string, number>;
  totalProductos: number;
}

export default function SelectorCategorias({
  categorias,
  categoriaSeleccionada,
  alSeleccionarCategoria,
  conteoPorCategoria,
  totalProductos,
}: SelectorCategoriasProps): React.JSX.Element {
  return (
    <div className="w-full">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        <button
          type="button"
          onClick={() => alSeleccionarCategoria('todas')}
          className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
            categoriaSeleccionada === 'todas'
              ? 'bg-[#16424B] text-white'
              : 'bg-white text-[#5B6168] hover:text-[#141619] hover:border-[#16424B]/40 border border-[#E6E2D8]'
          }`}
        >
          <span>Todas</span>
          <span
            className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
              categoriaSeleccionada === 'todas'
                ? 'bg-white/15 text-white'
                : 'bg-[#F8F7F4] text-[#5B6168]'
            }`}
          >
            {totalProductos}
          </span>
        </button>

        {categorias.map((categoria) => {
          const clave = normalizarTextoBusqueda(categoria);
          const seleccionada =
            categoriaSeleccionada !== 'todas' &&
            normalizarTextoBusqueda(categoriaSeleccionada) === clave;
          const cantidad = conteoPorCategoria[clave] || 0;

          return (
            <button
              key={clave}
              type="button"
              onClick={() => alSeleccionarCategoria(categoria)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                seleccionada
                  ? 'bg-[#16424B] text-white'
                  : 'bg-white text-[#5B6168] hover:text-[#141619] hover:border-[#16424B]/40 border border-[#E6E2D8]'
              }`}
            >
              <span>{categoria}</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
                  seleccionada
                    ? 'bg-white/15 text-white'
                    : 'bg-[#F8F7F4] text-[#5B6168]'
                }`}
              >
                {cantidad}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
