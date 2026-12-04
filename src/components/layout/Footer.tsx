import React from 'react';
import Link from 'next/link';
import { MessageCircle, ShieldCheck, AlertTriangle } from 'lucide-react';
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
    <footer className="bg-[#EFECE4]/70 text-[#141619] border-t border-[#E6E2D8] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* Identidad */}
          <div className="space-y-3">
            <span className="font-display block text-xl font-semibold tracking-tight text-[#141619]">
              {siteConfig.nombreTienda}
            </span>
            <p className="text-xs sm:text-sm text-[#5B6168] max-w-sm leading-relaxed">
              {siteConfig.descripcion}
            </p>
          </div>

          {/* Cómo comprar */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#141619]">
              Cómo hacer tu pedido
            </h4>
            <ol className="text-xs sm:text-sm text-[#5B6168] space-y-2 list-decimal list-inside leading-relaxed">
              <li>Explorá las categorías y agregá los productos que quieras.</li>
              <li>Ingresá tu nombre y enviá el pedido desde el carrito.</li>
              <li>Se registra con código único y se abre listo en WhatsApp.</li>
            </ol>
          </div>

          {/* Contacto y gestión */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#141619]">
              Contacto y gestión
            </h4>
            <div className="space-y-2.5 text-xs sm:text-sm">
              {whatsappOk ? (
                <a
                  href={enlaceWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-[#16424B] hover:text-[#0F3138] font-medium transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Atención directa por WhatsApp</span>
                </a>
              ) : (
                <p className="inline-flex items-center gap-2 text-[#B46927]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Falta configurar el número de WhatsApp del comercio.</span>
                </p>
              )}
              <div>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 text-[#5B6168] hover:text-[#141619] transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Panel de administración</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E6E2D8] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5B6168]">
          <p>
            © {new Date().getFullYear()} {siteConfig.nombreTienda}. Catálogo digital multirubro.
          </p>
          <p>Inventario actualizado en tiempo real</p>
        </div>
      </div>
    </footer>
  );
}
