// Definición de tipos para el Catálogo Web General

export interface Producto {
  id: string;
  nombre: string;
  categoria: string;          // Ej: "Indumentaria", "Calzado", "Electrónica", "Perfumes", etc.
  subcategoria?: string;       // Ej: "Remeras", "Zapatillas", "Smartphones", etc.
  marca?: string;              // Marca o fabricante
  precio: number;              // Precio de referencia (0 = "A consultar")
  stock: number;               // Cantidad disponible en inventario
  stockControlado?: boolean;   // false si la planilla no informa stock (se consulta por WhatsApp). Por defecto true
  disponible: boolean;         // Si está activo para mostrarse en el catálogo
  destacado?: boolean;         // Para mostrar en vitrina principal
  descripcionCorta: string;    // Resumen para tarjeta
  descripcionLarga?: string;   // Detalle completo para modal
  imagenUrl: string;           // URL de imagen principal
  sku?: string;                // Código interno o de barras opcional
  atributos?: Record<string, string>; // Talles, colores, capacidad, etc.
}

export interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

export interface DatosPedido {
  nombreCliente: string;
  direccionEntrega?: string;
  metodoPago?: string;
  observaciones?: string;
}
