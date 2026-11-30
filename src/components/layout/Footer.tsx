import React from 'react';
import { Store, MessageCircle } from 'lucide-react';
import { siteConfig, generarEnlaceWhatsApp } from '@/src/config/site';

export default function Footer(): React.JSX.Element {
  const enlaceWa = generarEnlaceWhatsApp('¡Hola! Necesito asesoramiento sobre los productos.');

  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Identidad */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center font-bold">
                <Store className="w-4 h-4" />
              </div>
              <span className="text-lg font-bold text-white tracking-tight">
                {siteConfig.nombreTienda}
              </span>
            </div>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              {siteConfig.descripcion}
            </p>
          </div>

          {/* Cómo funciona */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              ¿Cómo consultar?
            </h4>
            <ol className="text-xs text-slate-400 space-y-2 list-decimal list-inside">
              <li>Explorá el catálogo.</li>
              <li>Agregá a tu consulta los productos que te interesen.</li>
              <li>Enviá la consulta por WhatsApp y te confirmamos disponibilidad y precio vigente.</li>
            </ol>
          </div>

          {/* Contacto */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Contacto
            </h4>
            <div className="space-y-2 text-xs">
              <a
                href={enlaceWa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Atención directa por WhatsApp</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>© {new Date().getFullYear()} {siteConfig.nombreTienda}</p>
          <p>Precios de referencia sujetos a confirmación</p>
        </div>
      </div>
    </footer>
  );
}
