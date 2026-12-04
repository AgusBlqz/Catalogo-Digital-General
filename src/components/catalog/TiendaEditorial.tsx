'use client';

// Vista principal editorial: Hero asimétrico con vitrina de hasta 3 destacados + explorador del catálogo

import React, { useMemo, useState } from 'react';
import type { Producto } from '@/src/types/producto';
import { siteConfig } from '@/src/config/site';
import { formatearMoneda } from '@/src/lib/formato';
import { estaAgotado } from '@/src/lib/stock';
import ImagenProducto from '@/src/components/ui/ImagenProducto';
import CatalogoExplorador from '@/src/components/catalog/CatalogoExplorador';

interface TiendaEditorialProps {
  productosIniciales: Producto[];
  categorias: string[];
}

export default function TiendaEditorial({
  productosIniciales,
  categorias,
}: TiendaEditorialProps): React.JSX.Element {
  const [productoVitrina, setProductoVitrina] = useState<Producto | null>(null);

  const disponiblesCount = useMemo(
    () =>
      productosIniciales.filter(
        (p) => p.disponible === true && !estaAgotado(p)
      ).length,
    [productosIniciales]
  );

  const destacados = useMemo(
    () =>
      productosIniciales
        .filter((p) => p.disponible === true && p.destacado === true)
        .slice(0, 3),
    [productosIniciales]
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12 sm:space-y-16">
      {/* Hero Asimétrico Editorial */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pb-8 sm:pb-12 border-b border-[#E6E2D8]">
        {/* Columna izquierda narrativa */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-medium text-[#16424B]">
              {siteConfig.subtitulo}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight text-[#141619] leading-[1.06]">
              {siteConfig.nombreTienda}
            </h1>
            <p className="text-sm sm:text-base text-[#5B6168] leading-relaxed max-w-lg">
              {siteConfig.descripcion}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <a
              href="#catalogo"
              className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#16424B] hover:bg-[#0F3138] text-white text-sm font-medium transition-colors"
            >
              Explorar catálogo
            </a>

            <div className="flex items-center gap-6 text-xs sm:text-sm">
              <div>
                <span className="font-display block text-xl font-semibold text-[#141619] tabular-nums">
                  {disponiblesCount}
                </span>
                <span className="text-[#5B6168]">
                  {disponiblesCount === 1 ? 'artículo disponible' : 'artículos disponibles'}
                </span>
              </div>
              <div className="h-8 w-px bg-[#E6E2D8]" aria-hidden="true" />
              <div>
                <span className="font-display block text-xl font-semibold text-[#141619] tabular-nums">
                  {categorias.length}
                </span>
                <span className="text-[#5B6168]">
                  {categorias.length === 1 ? 'categoría activa' : 'categorías activas'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Columna derecha: Vitrina viva con hasta 3 destacados */}
        <div className="lg:col-span-6">
          {destacados.length === 3 ? (
            <div className="grid grid-cols-12 gap-3.5 items-stretch">
              {/* Destacado principal */}
              <button
                type="button"
                onClick={() => setProductoVitrina(destacados[0])}
                className="col-span-7 group text-left rounded-2xl border border-[#E6E2D8] bg-white p-2.5 hover:border-[#16424B]/45 transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#EFECE4]">
                  <ImagenProducto
                    src={destacados[0].imagenUrl}
                    alt={destacados[0].nombre}
                    sizes="(max-width: 1024px) 60vw, 28vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    priority
                  />
                </div>
                <div className="pt-2.5 px-1 space-y-0.5">
                  <p className="text-[11px] text-[#5B6168] truncate">
                    {destacados[0].categoria}
                  </p>
                  <p className="text-xs sm:text-sm font-medium text-[#141619] line-clamp-1 group-hover:text-[#16424B] transition-colors">
                    {destacados[0].nombre}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[#141619] tabular-nums">
                    {formatearMoneda(destacados[0].precio)}
                  </p>
                </div>
              </button>

              {/* Dos cards satélite */}
              <div className="col-span-5 flex flex-col gap-3.5">
                {destacados.slice(1, 3).map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => setProductoVitrina(prod)}
                    className="group text-left flex-1 rounded-2xl border border-[#E6E2D8] bg-white p-2 hover:border-[#16424B]/45 transition-colors cursor-pointer flex flex-col justify-between"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#EFECE4]">
                      <ImagenProducto
                        src={prod.imagenUrl}
                        alt={prod.nombre}
                        sizes="(max-width: 1024px) 40vw, 18vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="pt-2 px-1">
                      <p className="text-xs font-medium text-[#141619] line-clamp-1 group-hover:text-[#16424B] transition-colors">
                        {prod.nombre}
                      </p>
                      <p className="text-xs font-semibold text-[#5B6168] tabular-nums">
                        {formatearMoneda(prod.precio)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : destacados.length > 0 ? (
            <div
              className={`grid gap-4 ${
                destacados.length === 2 ? 'grid-cols-2' : 'grid-cols-1 max-w-sm mx-auto'
              }`}
            >
              {destacados.map((prod, idx) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => setProductoVitrina(prod)}
                  className="group text-left rounded-2xl border border-[#E6E2D8] bg-white p-3 hover:border-[#16424B]/45 transition-colors cursor-pointer"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#EFECE4]">
                    <ImagenProducto
                      src={prod.imagenUrl}
                      alt={prod.nombre}
                      sizes="(max-width: 1024px) 50vw, 25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      priority={idx === 0}
                    />
                  </div>
                  <div className="pt-3 px-0.5 space-y-0.5">
                    <p className="text-xs text-[#5B6168] truncate">
                      {prod.categoria}
                    </p>
                    <p className="text-sm font-medium text-[#141619] line-clamp-1 group-hover:text-[#16424B] transition-colors">
                      {prod.nombre}
                    </p>
                    <p className="text-sm font-semibold text-[#141619] tabular-nums">
                      {formatearMoneda(prod.precio)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-[#E6E2D8] bg-[#EFECE4]/70 p-8 sm:p-10 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#16424B]">
                  Selección actualizada
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141619] leading-snug">
                  Explorá nuestra propuesta por rubro y armá tu pedido sin registros.
                </h2>
              </div>
              {categorias.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {categorias.slice(0, 6).map((cat) => (
                    <span
                      key={cat}
                      className="px-3 py-1 rounded-full bg-white border border-[#E6E2D8] text-xs text-[#5B6168]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Explorador interactivo del Catálogo */}
      <section id="catalogo" className="scroll-mt-24 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141619]">
              Catálogo completo
            </h2>
            <p className="text-xs sm:text-sm text-[#5B6168] mt-1">
              Filtrá por categoría, disponibilidad o buscá por nombre y SKU.
            </p>
          </div>
        </div>

        <CatalogoExplorador
          productosIniciales={productosIniciales}
          productoExterno={productoVitrina}
          alLimpiarProductoExterno={() => setProductoVitrina(null)}
        />
      </section>
    </main>
  );
}
