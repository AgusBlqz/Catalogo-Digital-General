// Página principal del Catálogo Web General

import React from 'react';
import { obtenerProductos, extraerCategorias } from '@/src/services/productos';
import TiendaEditorial from '@/src/components/catalog/TiendaEditorial';

export const dynamic = 'force-dynamic';

export default async function PaginaInicio(): Promise<React.JSX.Element> {
  const productos = await obtenerProductos({ soloDisponibles: true });
  const categorias = extraerCategorias(productos);

  return (
    <TiendaEditorial
      productosIniciales={productos}
      categorias={categorias}
    />
  );
}
