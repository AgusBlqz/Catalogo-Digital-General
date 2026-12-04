'use client';

// Contexto global del Carrito de Compras con almacenamiento sincronizado, stock opcional y reconciliación

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ItemCarrito, Producto } from '@/src/types/producto';
import {
  MAXIMO_SIN_CONTROL_STOCK,
  controlaStock,
  estaAgotado,
  maximoUnidades,
} from '@/src/lib/stock';
import { normalizarImagenUrl } from '@/src/lib/validacion';

const STORAGE_KEY = 'catalogo_carrito_v1';

interface CartStoreState {
  items: ItemCarrito[];
  avisoReconciliacion: string | null;
}

const SERVER_SNAPSHOT: CartStoreState = {
  items: [],
  avisoReconciliacion: null,
};

let storeState: CartStoreState | null = null;
const listeners = new Set<() => void>();

function emitirCambio(): void {
  listeners.forEach((listener) => listener());
}

function guardarEnStorage(items: ItemCarrito[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.error('Error al guardar el carrito en localStorage:', e);
  }
}

function sanitizarItemsCargados(crudo: unknown): ItemCarrito[] {
  if (!Array.isArray(crudo)) return [];
  const validos: ItemCarrito[] = [];

  for (const entrada of crudo) {
    if (!entrada || typeof entrada !== 'object') continue;
    const item = entrada as Partial<ItemCarrito>;
    const prod = item.producto;
    const cantidad = Number(item.cantidad);

    if (
      !prod ||
      typeof prod.id !== 'string' ||
      !prod.id.trim() ||
      !Number.isInteger(cantidad) ||
      cantidad <= 0
    ) {
      continue;
    }

    validos.push({
      producto: {
        ...prod,
        stockControlado: controlaStock(prod),
        imagenUrl: normalizarImagenUrl(prod.imagenUrl),
      },
      cantidad,
    });
  }

  return validos;
}

function asegurarStoreInicializado(): CartStoreState {
  if (storeState) return storeState;

  let itemsIniciales: ItemCarrito[] = [];
  if (typeof window !== 'undefined') {
    try {
      const guardado = window.localStorage.getItem(STORAGE_KEY);
      if (guardado) {
        itemsIniciales = sanitizarItemsCargados(JSON.parse(guardado));
      }
    } catch (e) {
      console.error('Error al leer el carrito de localStorage:', e);
    }
  }

  storeState = {
    items: itemsIniciales,
    avisoReconciliacion: null,
  };
  return storeState;
}

function subscribeCart(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getCartSnapshot(): CartStoreState {
  return asegurarStoreInicializado();
}

function getCartServerSnapshot(): CartStoreState {
  return SERVER_SNAPSHOT;
}

function actualizarItemsStore(
  nuevosItems: ItemCarrito[],
  aviso?: string | null
): void {
  const actual = asegurarStoreInicializado();
  storeState = {
    items: nuevosItems,
    avisoReconciliacion: aviso !== undefined ? aviso : actual.avisoReconciliacion,
  };
  guardarEnStorage(nuevosItems);
  emitirCambio();
}

interface CartContextType {
  items: ItemCarrito[];
  abierto: boolean;
  totalUnidades: number;
  totalPrecio: number;
  tieneItemsAConsultar: boolean;
  tieneItemsConPrecio: boolean;
  avisoReconciliacion: string | null;
  limpiarAvisoReconciliacion: () => void;
  abrirCarrito: () => void;
  cerrarCarrito: () => void;
  alternarCarrito: () => void;
  agregarProducto: (
    producto: Producto,
    cantidad?: number
  ) => { exito: boolean; mensaje?: string };
  actualizarCantidad: (productoId: string, cantidad: number) => void;
  eliminarProducto: (productoId: string) => void;
  vaciarCarrito: () => void;
  reconciliarConCatalogo: (productosCatalogo: Producto[]) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const estado = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getCartServerSnapshot
  );
  const [abierto, setAbierto] = useState<boolean>(false);

  const abrirCarrito = useCallback((): void => setAbierto(true), []);
  const cerrarCarrito = useCallback((): void => setAbierto(false), []);
  const alternarCarrito = useCallback((): void => setAbierto((prev) => !prev), []);

  const limpiarAvisoReconciliacion = useCallback((): void => {
    const actual = asegurarStoreInicializado();
    if (actual.avisoReconciliacion === null) return;
    storeState = { ...actual, avisoReconciliacion: null };
    emitirCambio();
  }, []);

  const agregarProducto = useCallback(
    (producto: Producto, cantidad: number = 1): { exito: boolean; mensaje?: string } => {
      if (!producto.disponible) {
        return {
          exito: false,
          mensaje: 'Este producto no está disponible para la venta.',
        };
      }

      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        return {
          exito: false,
          mensaje: 'La cantidad debe ser un número entero positivo.',
        };
      }

      if (estaAgotado(producto)) {
        return { exito: false, mensaje: 'Producto sin stock disponible.' };
      }

      const actual = asegurarStoreInicializado().items;
      const existente = actual.find((item) => item.producto.id === producto.id);
      const cantidadActual = existente ? existente.cantidad : 0;
      const nuevaCantidad = cantidadActual + cantidad;
      const maximo = maximoUnidades(producto);

      if (nuevaCantidad > maximo) {
        return {
          exito: false,
          mensaje: controlaStock(producto)
            ? `Solo hay ${producto.stock} unidades disponibles de este producto.`
            : `Podés agregar hasta ${MAXIMO_SIN_CONTROL_STOCK} unidades por pedido para este producto.`,
        };
      }

      const productoNormalizado: Producto = {
        ...producto,
        stockControlado: controlaStock(producto),
        imagenUrl: normalizarImagenUrl(producto.imagenUrl),
      };

      const siguientes = existente
        ? actual.map((item) =>
            item.producto.id === producto.id
              ? { producto: productoNormalizado, cantidad: nuevaCantidad }
              : item
          )
        : [...actual, { producto: productoNormalizado, cantidad }];

      actualizarItemsStore(siguientes);
      setAbierto(true);
      return { exito: true };
    },
    []
  );

  const eliminarProducto = useCallback((productoId: string): void => {
    const actual = asegurarStoreInicializado().items;
    const siguientes = actual.filter((item) => item.producto.id !== productoId);
    if (siguientes.length === actual.length) return;
    actualizarItemsStore(siguientes);
  }, []);

  const actualizarCantidad = useCallback(
    (productoId: string, cantidad: number): void => {
      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        eliminarProducto(productoId);
        return;
      }

      const actual = asegurarStoreInicializado().items;
      const existente = actual.find((item) => item.producto.id === productoId);
      if (!existente) return;

      const maxStock = maximoUnidades(existente.producto);
      if (maxStock <= 0 || !existente.producto.disponible) {
        eliminarProducto(productoId);
        return;
      }

      const cantidadAjustada = Math.min(cantidad, maxStock);
      if (cantidadAjustada <= 0) {
        eliminarProducto(productoId);
        return;
      }

      const siguientes = actual.map((item) =>
        item.producto.id === productoId
          ? { ...item, cantidad: cantidadAjustada }
          : item
      );
      actualizarItemsStore(siguientes);
    },
    [eliminarProducto]
  );

  const vaciarCarrito = useCallback((): void => {
    actualizarItemsStore([]);
  }, []);

  const reconciliarConCatalogo = useCallback((productosCatalogo: Producto[]): void => {
    const actual = asegurarStoreInicializado();
    if (actual.items.length === 0) return;

    const mapa = new Map(productosCatalogo.map((p) => [p.id, p]));
    const cambios: string[] = [];
    const siguientes: ItemCarrito[] = [];
    let huboCambioEstructura = false;

    for (const item of actual.items) {
      const real = mapa.get(item.producto.id);
      if (!real || !real.disponible || estaAgotado(real)) {
        huboCambioEstructura = true;
        cambios.push(`Se quitó "${item.producto.nombre}" (sin stock o no disponible)`);
        continue;
      }

      const maximo = maximoUnidades(real);
      const cantidadNueva = Math.min(item.cantidad, maximo);
      if (cantidadNueva !== item.cantidad) {
        huboCambioEstructura = true;
        cambios.push(
          `Se ajustó "${real.nombre}" a ${cantidadNueva} u. por disponibilidad vigente`
        );
      }

      if (real.precio !== item.producto.precio) {
        huboCambioEstructura = true;
        cambios.push(`Se actualizó el precio de "${real.nombre}"`);
      }

      const imgReal = normalizarImagenUrl(real.imagenUrl);
      if (
        real.nombre !== item.producto.nombre ||
        real.stock !== item.producto.stock ||
        controlaStock(real) !== controlaStock(item.producto) ||
        imgReal !== item.producto.imagenUrl ||
        real.sku !== item.producto.sku ||
        real.categoria !== item.producto.categoria
      ) {
        huboCambioEstructura = true;
      }

      siguientes.push({
        producto: {
          ...real,
          stockControlado: controlaStock(real),
          imagenUrl: imgReal,
        },
        cantidad: cantidadNueva,
      });
    }

    if (!huboCambioEstructura) return;

    const mensaje =
      cambios.length > 0
        ? `Actualizamos tu pedido según el inventario vigente: ${cambios.join('; ')}.`
        : actual.avisoReconciliacion;

    actualizarItemsStore(siguientes, mensaje);
  }, []);

  const totalUnidades = useMemo(
    () => estado.items.reduce((acc, item) => acc + item.cantidad, 0),
    [estado.items]
  );

  const totalPrecio = useMemo(
    () =>
      estado.items.reduce(
        (acc, item) =>
          acc +
          (Number.isFinite(item.producto.precio) && item.producto.precio > 0
            ? item.producto.precio * item.cantidad
            : 0),
        0
      ),
    [estado.items]
  );

  const tieneItemsAConsultar = useMemo(
    () =>
      estado.items.some(
        (item) => !Number.isFinite(item.producto.precio) || item.producto.precio <= 0
      ),
    [estado.items]
  );

  const tieneItemsConPrecio = useMemo(
    () =>
      estado.items.some(
        (item) => Number.isFinite(item.producto.precio) && item.producto.precio > 0
      ),
    [estado.items]
  );

  const valor = useMemo<CartContextType>(
    () => ({
      items: estado.items,
      abierto,
      totalUnidades,
      totalPrecio,
      tieneItemsAConsultar,
      tieneItemsConPrecio,
      avisoReconciliacion: estado.avisoReconciliacion,
      limpiarAvisoReconciliacion,
      abrirCarrito,
      cerrarCarrito,
      alternarCarrito,
      agregarProducto,
      actualizarCantidad,
      eliminarProducto,
      vaciarCarrito,
      reconciliarConCatalogo,
    }),
    [
      estado.items,
      estado.avisoReconciliacion,
      abierto,
      totalUnidades,
      totalPrecio,
      tieneItemsAConsultar,
      tieneItemsConPrecio,
      limpiarAvisoReconciliacion,
      abrirCarrito,
      cerrarCarrito,
      alternarCarrito,
      agregarProducto,
      actualizarCantidad,
      eliminarProducto,
      vaciarCarrito,
      reconciliarConCatalogo,
    ]
  );

  return <CartContext.Provider value={valor}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart debe ser utilizado dentro de un CartProvider');
  }
  return context;
}
