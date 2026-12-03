'use client';

// Selector dinámico de categorías en formato de píldoras responsivas
import React from 'react';
import { Layers } from 'lucide-react';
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
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1.5 px-0.5">
        {/* Píldora: Todas */}
        <button
          type="button"
          onClick={() => alSeleccionarCategoria('todas')}
          className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
            categoriaSeleccionada === 'todas'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Todas</span>
          <span
            className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
              categoriaSeleccionada === 'todas'
                ? 'bg-slate-700 text-slate-200'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {totalProductos}
          </span>
        </button>

        {/* Píldoras por cada categoría activa */}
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
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                seleccionada
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
              }`}
            >
              <span>{categoria}</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
                  seleccionada
                    ? 'bg-slate-700 text-slate-200'
                    : 'bg-slate-100 text-slate-500'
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
