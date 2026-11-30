'use client';

// Contexto global del Carrito de Compras para el Catálogo Web General
import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import type { ItemCarrito, Producto } from '@/src/types/producto';
import { estaAgotado, maximoUnidades } from '@/src/lib/stock';

interface CartContextType {
  items: ItemCarrito[];
  abierto: boolean;
  totalUnidades: number;
  totalPrecio: number;
  abrirCarrito: () => void;
  cerrarCarrito: () => void;
  alternarCarrito: () => void;
  agregarProducto: (producto: Producto, cantidad?: number) => { exito: boolean; mensaje?: string };
  actualizarCantidad: (productoId: string, cantidad: number) => void;
  eliminarProducto: (productoId: string) => void;
  vaciarCarrito: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY = 'catalogo_carrito_v1';

export function CartProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [items, setItems] = useState<ItemCarrito[]>([]);
  const [abierto, setAbierto] = useState<boolean>(false);
  const [montado, setMontado] = useState<boolean>(false);

  // Carga inicial segura desde localStorage (solo en cliente)
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY);
      if (guardado) {
        const parseado = JSON.parse(guardado);
        if (Array.isArray(parseado)) {
          // Se restaura después del montaje para evitar diferencias de hidratación entre servidor y cliente
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setItems(parseado);
        }
      }
    } catch (e) {
      console.error('Error al leer el carrito de localStorage:', e);
    }
    setMontado(true);
  }, []);

  // Guarda en localStorage cuando cambian los items
  useEffect(() => {
    if (!montado) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.error('Error al guardar el carrito:', e);
    }
  }, [items, montado]);

  const abrirCarrito = (): void => setAbierto(true);
  const cerrarCarrito = (): void => setAbierto(false);
  const alternarCarrito = (): void => setAbierto((prev) => !prev);

  const agregarProducto = (
    producto: Producto,
    cantidad: number = 1
  ): { exito: boolean; mensaje?: string } => {
    if (estaAgotado(producto)) {
      return { exito: false, mensaje: 'Producto sin stock disponible' };
    }

    const maximo = maximoUnidades(producto);
    let resultado = { exito: true, mensaje: undefined as string | undefined };

    setItems((prevItems) => {
      const existente = prevItems.find((item) => item.producto.id === producto.id);
      const cantidadActual = existente ? existente.cantidad : 0;
      const nuevaCantidad = cantidadActual + cantidad;

      if (nuevaCantidad > maximo) {
        resultado = {
          exito: false,
          mensaje: `Solo podés agregar hasta ${maximo} unidades de este producto.`,
        };
        return prevItems;
      }

      if (existente) {
        return prevItems.map((item) =>
          item.producto.id === producto.id
            ? { ...item, cantidad: nuevaCantidad }
            : item
        );
      }

      return [...prevItems, { producto, cantidad }];
    });

    if (resultado.exito) {
      setAbierto(true); // Abre el carrito para dar confirmación visual inmediata
    }

    return resultado;
  };

  const actualizarCantidad = (productoId: string, cantidad: number): void => {
    if (cantidad <= 0) {
      eliminarProducto(productoId);
      return;
    }

    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.producto.id === productoId) {
          const maxStock = maximoUnidades(item.producto);
          const cantidadAjustada = Math.min(cantidad, maxStock);
          return { ...item, cantidad: cantidadAjustada };
        }
        return item;
      })
    );
  };

  const eliminarProducto = (productoId: string): void => {
    setItems((prevItems) => prevItems.filter((item) => item.producto.id !== productoId));
  };

  const vaciarCarrito = (): void => {
    setItems([]);
  };

  const totalUnidades = useMemo(() => {
    return items.reduce((acc, item) => acc + item.cantidad, 0);
  }, [items]);

  const totalPrecio = useMemo(() => {
    return items.reduce((acc, item) => acc + item.producto.precio * item.cantidad, 0);
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        abierto,
        totalUnidades,
        totalPrecio,
        abrirCarrito,
        cerrarCarrito,
        alternarCarrito,
        agregarProducto,
        actualizarCantidad,
        eliminarProducto,
        vaciarCarrito,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart debe ser utilizado dentro de un CartProvider');
  }
  return context;
}
