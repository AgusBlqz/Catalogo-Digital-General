'use client';

// Barra de navegación principal con acceso al carrito, contacto y panel admin
import React from 'react';
import Link from 'next/link';
import { ShoppingBag, MessageCircle, Store, ShieldCheck } from 'lucide-react';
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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Identidad / Marca */}
        <Link href="/" className="flex items-center gap-2.5 group min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:bg-slate-800 transition-colors">
            <Store className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-teal-400" />
          </div>
          <div className="min-w-0">
            <span className="block text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
              {siteConfig.nombreTienda}
            </span>
            <p className="text-[11px] text-slate-500 hidden sm:block truncate">
              {siteConfig.subtitulo}
            </p>
          </div>
        </Link>

        {/* Acciones principales */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Enlace al panel de administración */}
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            title="Ir al panel de administración"
          >
            <ShieldCheck className="w-4 h-4 text-slate-500" />
            <span>Admin</span>
          </Link>

          {/* Botón WhatsApp solo si está configurado */}
          {whatsappOk ? (
            <a
              href={enlaceWa}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Contactar por WhatsApp"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-xl transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-teal-700" />
              <span className="hidden md:inline">WhatsApp</span>
            </a>
          ) : (
            <span
              title="Falta configurar el número de WhatsApp en .env.local"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl"
            >
              <MessageCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>WhatsApp sin configurar</span>
            </span>
          )}

          {/* Botón del Carrito */}
          <button
            type="button"
            onClick={abrirCarrito}
            aria-label={`Ver pedido con ${totalUnidades} artículos`}
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 active:scale-95 transition-all shadow-xs cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-teal-400" />
            <span className="hidden sm:inline">Pedido</span>
            {totalUnidades > 0 && (
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-teal-400 text-slate-950 font-bold text-[11px] tabular-nums">
                {totalUnidades}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
