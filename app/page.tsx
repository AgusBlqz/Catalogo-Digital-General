// Página principal del Catálogo Web General
import React from 'react';
import { obtenerProductos } from '@/src/services/productos';
import CatalogoExplorador from '@/src/components/catalog/CatalogoExplorador';
import { siteConfig } from '@/src/config/site';
import { Sparkles, ShoppingBag, ShieldCheck } from 'lucide-react';

export const revalidate = 30; // Revalida cada 30 segundos desde Google Sheets

export default async function PaginaInicio(): Promise<React.JSX.Element> {
  // Los productos marcados como no disponibles en la planilla no se muestran
  const productos = (await obtenerProductos()).filter((p) => p.disponible !== false);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Sección Hero / Bienvenida */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
        {/* Adorno sutil de fondo */}
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-2xl space-y-4 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs text-emerald-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Catálogo actualizado</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Bienvenido a {siteConfig.nombreTienda}
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {siteConfig.descripcion}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <div className="flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              <span>Armá tu consulta sin registrarte</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Disponibilidad y precio vigente por WhatsApp</span>
            </div>
          </div>
        </div>
      </section>

      {/* Explorador interactivo del Catálogo */}
      <section id="catalogo">
        <CatalogoExplorador productosIniciales={productos} />
      </section>
    </main>
  );
}
