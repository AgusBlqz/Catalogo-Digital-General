// Página del panel administrativo protegida por sesión en servidor

import React from 'react';
import { estaAutenticadoAdmin } from '@/src/server/auth';
import { obtenerRepositorio } from '@/src/server/repositories';
import AdminPanel from '@/src/components/admin/AdminPanel';
import type { Pedido, Producto } from '@/src/types/producto';

export const dynamic = 'force-dynamic';

export default async function AdminPage(): Promise<React.JSX.Element> {
  const autenticado = await estaAutenticadoAdmin();

  let productosIniciales: Producto[] = [];
  let pedidosIniciales: Pedido[] = [];

  if (autenticado) {
    try {
      const repo = obtenerRepositorio();
      [productosIniciales, pedidosIniciales] = await Promise.all([
        repo.obtenerProductos({ soloDisponibles: false }),
        repo.obtenerPedidos(),
      ]);
    } catch (error) {
      console.error('[ADMIN PAGE LOAD ERROR]:', error);
    }
  }

  return (
    <AdminPanel
      autenticadoInicial={autenticado}
      productosIniciales={productosIniciales}
      pedidosIniciales={pedidosIniciales}
    />
  );
}
