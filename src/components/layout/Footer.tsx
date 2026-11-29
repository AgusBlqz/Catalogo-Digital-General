import React from 'react';
import Link from 'next/link';
import { Store, MessageCircle, ShieldCheck } from 'lucide-react';
import { siteConfig, generarEnlaceWhatsApp } from '@/src/config/site';

export default function Footer(): React.JSX.Element {
  const enlaceWa = generarEnlaceWhatsApp(
    `¡Hola ${siteConfig.nombreTienda}! Necesito asesoramiento sobre los productos.`
  );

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
              ¿Cómo comprar?
            </h4>
            <ol className="text-xs text-slate-400 space-y-2 list-decimal list-inside">
              <li>Elegí los productos y agregalos al pedido.</li>
              <li>Revisá tu carrito y hacé clic en &quot;Confirmar Pedido&quot;.</li>
              <li>Se abrirá WhatsApp con el detalle listo para coordinar pago y entrega.</li>
            </ol>
          </div>

          {/* Contacto y Enlaces */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Contacto y Gestión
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
              <div>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Panel de Administración CRUD</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>© {new Date().getFullYear()} {siteConfig.nombreTienda}. Todos los derechos reservados.</p>
          <p>Desarrollado con Next.js y Tailwind CSS</p>
        </div>
      </div>
    </footer>
  );
}
