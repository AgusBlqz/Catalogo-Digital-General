'use client';

// Barra de navegación editorial con acceso al catálogo, panel admin, WhatsApp y carrito

import React from 'react';
import Link from 'next/link';
import { ShoppingBag, MessageCircle, ShieldCheck } from 'lucide-react';
import { useCart } from '@/src/context/CartContext';
import {
  siteConfig,
  generarEnlaceWhatsApp,
  tieneWhatsAppConfigurado,
} from '@/src/config/site';

export default function Navbar(): React.JSX.Element {
  const { totalUnidades, abrirCarrito } = useCart();
  const whatsappOk = tieneWhatsAppConfigurado();
  const enlaceWa = whatsappOk
    ? generarEnlaceWhatsApp(
        `¡Hola ${siteConfig.nombreTienda}! Quiero hacerles una consulta general.`
      )
    : '';

  return (
    <header className="sticky top-0 z-40 bg-[#F8F7F4]/88 backdrop-blur-md border-b border-[#E6E2D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[70px] flex items-center justify-between gap-4">
        {/* Identidad tipográfica */}
        <Link href="/" className="min-w-0 group">
          <span className="font-display block text-lg sm:text-xl font-semibold tracking-tight text-[#141619] group-hover:text-[#16424B] transition-colors leading-tight truncate">
            {siteConfig.nombreTienda}
          </span>
          <p className="text-[11px] sm:text-xs text-[#5B6168] hidden sm:block truncate">
            {siteConfig.subtitulo}
          </p>
        </Link>

        {/* Navegación y acciones */}
        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-1.5 sm:gap-2.5 shrink-0"
        >
          <Link
            href="/#catalogo"
            className="hidden sm:inline-flex items-center px-3 py-1.5 text-xs sm:text-sm font-medium text-[#5B6168] hover:text-[#141619] rounded-full hover:bg-[#EFECE4]/70 transition-colors"
          >
            Catálogo
          </Link>

          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-[#5B6168] hover:text-[#141619] rounded-full hover:bg-[#EFECE4]/70 transition-colors"
            title="Ir al panel de administración"
          >
            <ShieldCheck className="w-4 h-4 text-[#5B6168]" />
            <span>Admin</span>
          </Link>

          {whatsappOk ? (
            <a
              href={enlaceWa}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Contactar por WhatsApp"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-[#16424B] border border-[#E6E2D8] bg-white hover:bg-[#EFECE4]/60 rounded-full transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#16424B]" />
              <span className="hidden md:inline">WhatsApp</span>
            </a>
          ) : (
            <span
              title="Falta configurar el número de WhatsApp en .env.local"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B46927] bg-[#FBF6F0] border border-[#E6E2D8] rounded-full"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#B46927]" />
              <span>WhatsApp sin configurar</span>
            </span>
          )}

          <button
            type="button"
            onClick={abrirCarrito}
            aria-label={`Ver pedido con ${totalUnidades} artículos`}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium bg-[#16424B] hover:bg-[#0F3138] text-white transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Pedido</span>
            {totalUnidades > 0 && (
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#F8F7F4] text-[#141619] font-semibold text-[11px] tabular-nums">
                {totalUnidades}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
