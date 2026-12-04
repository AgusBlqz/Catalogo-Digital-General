// Definición de tipos del dominio para el Catálogo Web General

export interface Producto {
  id: string;
  nombre: string;
  categoria: string;
  subcategoria?: string;
  marca?: string;
  precio: number;
  stock: number;
  stockControlado?: boolean;
  disponible: boolean;
  destacado?: boolean;
  descripcionCorta: string;
  descripcionLarga?: string;
  imagenUrl: string;
  sku?: string;
  atributos?: Record<string, string>;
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

export type EstadoPedido = "Pendiente" | "Confirmado" | "Cancelado";

export interface ItemPedido {
  productoId: string;
  sku?: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  subtotal: number;
}

export interface ClientePedido {
  nombre: string;
  direccion?: string;
  observaciones?: string;
}

export interface Pedido {
  id: string;
  fechaCreacion: string;
  fechaConfirmacion?: string;
  fechaCancelacion?: string;
  estado: EstadoPedido;
  items: ItemPedido[];
  total: number;
  cliente: ClientePedido;
}

export type ModoImportacion = "restock" | "reemplazar";

export interface ErrorFilaImportacion {
  fila: number;
  hoja?: string;
  motivo: string;
  referencia?: string;
}

export interface ResultadoImportacion {
  creados: number;
  actualizados: number;
  omitidos: number;
  errores: ErrorFilaImportacion[];
  totalFilasProcesadas: number;
  hojasProcesadas?: string[];
  imagenesExtraidas?: number;
}

export interface DetalleFaltanteStock {
  productoId: string;
  nombre: string;
  solicitado: number;
  disponible: number;
  motivo: string;
}
