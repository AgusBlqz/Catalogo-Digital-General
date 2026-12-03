import React from 'react';
import Link from 'next/link';
import { Store, MessageCircle, ShieldCheck, AlertTriangle } from 'lucide-react';
import {
  siteConfig,
  generarEnlaceWhatsApp,
  tieneWhatsAppConfigurado,
} from '@/src/config/site';

export default function Footer(): React.JSX.Element {
  const whatsappOk = tieneWhatsAppConfigurado();
  const enlaceWa = whatsappOk
    ? generarEnlaceWhatsApp(
        `¡Hola ${siteConfig.nombreTienda}! Necesito asesoramiento sobre los productos.`
      )
    : '';

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Identidad */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center font-bold">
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
            <h4 className="text-xs font-semibold text-white mb-3">
              ¿Cómo comprar?
            </h4>
            <ol className="text-xs text-slate-400 space-y-2 list-decimal list-inside">
              <li>Elegí los productos y agregalos al pedido.</li>
              <li>Ingresá tu nombre y enviá tu pedido desde el carrito.</li>
              <li>Tu solicitud se registra con código único y se abre en WhatsApp.</li>
            </ol>
          </div>

          {/* Contacto y Enlaces */}
          <div>
            <h4 className="text-xs font-semibold text-white mb-3">
              Contacto y gestión
            </h4>
            <div className="space-y-2.5 text-xs">
              {whatsappOk ? (
                <a
                  href={enlaceWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-teal-400 hover:text-teal-300 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Atención directa por WhatsApp</span>
                </a>
              ) : (
                <p className="inline-flex items-center gap-2 text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Falta configurar el número de WhatsApp del comercio.</span>
                </p>
              )}
              <div>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Panel de administración</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>
            © {new Date().getFullYear()} {siteConfig.nombreTienda}. Catálogo digital multirubro.
          </p>
          <p>Stock sincronizado</p>
        </div>
      </div>
    </footer>
  );
}
