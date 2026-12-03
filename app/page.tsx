// Página principal del Catálogo Web General
import React from 'react';
import { obtenerProductos, extraerCategorias } from '@/src/services/productos';
import CatalogoExplorador from '@/src/components/catalog/CatalogoExplorador';
import { siteConfig } from '@/src/config/site';
import { PackageCheck, MessageSquareCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function PaginaInicio(): Promise<React.JSX.Element> {
  const productos = await obtenerProductos({ soloDisponibles: true });
  const categorias = extraerCategorias(productos);
  const conStock = productos.filter((p) => p.stock > 0).length;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
      {/* Cabecera editorial de tienda */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-9 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-teal-700">
              {siteConfig.subtitulo}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-950 leading-tight">
              {siteConfig.nombreTienda}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              {siteConfig.descripcion}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
            <div className="rounded-xl border border-slate-200 bg-[#f6f7f9] px-4 py-2.5">
              <span className="block text-[11px] text-slate-500">Disponibles hoy</span>
              <span className="text-lg font-bold text-slate-900 tabular-nums">
                {conStock} {conStock === 1 ? 'producto' : 'productos'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#f6f7f9] px-4 py-2.5">
              <span className="block text-[11px] text-slate-500">Rubros activos</span>
              <span className="text-lg font-bold text-slate-900 tabular-nums">
                {categorias.length}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <PackageCheck className="w-4 h-4 text-teal-700" />
            Stock actualizado desde inventario
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageSquareCheck className="w-4 h-4 text-teal-700" />
            Pedido directo por WhatsApp sin registro
          </span>
        </div>
      </section>

      {/* Explorador interactivo del Catálogo */}
      <section id="catalogo">
        <CatalogoExplorador productosIniciales={productos} />
      </section>
    </main>
  );
}
