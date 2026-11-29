'use client';

// Barra de navegación principal con acceso al carrito y contacto directo
import React from 'react';
import Link from 'next/link';
import { ShoppingBag, MessageCircle, Store, ShieldCheck } from 'lucide-react';
import { useCart } from '@/src/context/CartContext';
import { siteConfig, generarEnlaceWhatsApp } from '@/src/config/site';

export default function Navbar(): React.JSX.Element {
  const { totalUnidades, abrirCarrito } = useCart();

  const enlaceWa = generarEnlaceWhatsApp(
    `¡Hola ${siteConfig.nombreTienda}! Quiero hacerles una consulta general.`
  );

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Identidad / Marca */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg shadow-xs group-hover:bg-slate-800 transition-colors">
            <Store className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
              {siteConfig.nombreTienda}
            </h1>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              {siteConfig.subtitulo}
            </p>
          </div>
        </Link>

        {/* Acciones principales */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Enlace al panel de administración CRUD */}
          <Link
            href="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            title="Administrar productos y stock"
          >
            <ShieldCheck className="w-4 h-4 text-slate-400" />
            <span>Admin</span>
          </Link>

          {/* Botón WhatsApp */}
          <a
            href={enlaceWa}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contactar por WhatsApp"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span className="hidden md:inline">WhatsApp</span>
          </a>

          {/* Botón Flotante/Header del Carrito */}
          <button
            type="button"
            onClick={abrirCarrito}
            aria-label={`Ver pedido con ${totalUnidades} artículos`}
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 active:scale-95 transition-all shadow-xs cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">Pedido</span>
            {totalUnidades > 0 && (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500 text-slate-950 font-bold text-[11px] animate-in zoom-in-75">
                {totalUnidades}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
