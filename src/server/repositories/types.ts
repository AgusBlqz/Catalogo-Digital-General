// Contrato del repositorio desacoplado y errores de dominio

import type { HojaPlanillaEntrada } from "@/src/lib/planillas";
import type {
  ClientePedido,
  DetalleFaltanteStock,
  EstadoPedido,
  ModoImportacion,
  Pedido,
  Producto,
  ResultadoImportacion,
} from "@/src/types/producto";

export class ValidacionError extends Error {
  readonly status = 400;
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ValidacionError";
  }
}

export class NoEncontradoError extends Error {
  readonly status = 404;
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "NoEncontradoError";
  }
}

export class StockInsuficienteError extends Error {
  readonly status = 409;
  readonly faltantes: DetalleFaltanteStock[];

  constructor(mensaje: string, faltantes: DetalleFaltanteStock[]) {
    super(mensaje);
    this.name = "StockInsuficienteError";
    this.faltantes = faltantes;
  }
}

export class TransicionInvalidaError extends Error {
  readonly status = 409;
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "TransicionInvalidaError";
  }
}

export class ConfiguracionRepositorioError extends Error {
  readonly status = 500;
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ConfiguracionRepositorioError";
  }
}

export interface FiltroProductosRepo {
  soloDisponibles?: boolean;
}

export type CrearProductoInput = Omit<Producto, "id"> & { id?: string };
export type ModificarProductoInput = Partial<Producto> & { id: string };

export interface CrearPedidoInput {
  items: Array<{ productoId: string; cantidad: number }>;
  cliente: ClientePedido;
}

export interface FiltroPedidosRepo {
  estado?: EstadoPedido;
  q?: string;
}

export interface RepositorioCatalogo {
  obtenerProductos(filtro?: FiltroProductosRepo): Promise<Producto[]>;
  obtenerProductoPorId(id: string): Promise<Producto | null>;
  crearProducto(datos: CrearProductoInput): Promise<Producto>;
  modificarProducto(datos: ModificarProductoInput): Promise<Producto>;
  actualizarStockProducto(id: string, stock: number): Promise<Producto>;
  eliminarProducto(id: string): Promise<void>;
  importarFilasProductos(
    filas: string[][],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion>;
  importarHojasProductos(
    hojas: HojaPlanillaEntrada[],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion>;
  sincronizarDesdeExcelLocal?(
    modo?: ModoImportacion
  ): Promise<ResultadoImportacion>;

  obtenerPedidos(filtro?: FiltroPedidosRepo): Promise<Pedido[]>;
  crearPedido(datos: CrearPedidoInput): Promise<Pedido>;
  confirmarPedido(id: string): Promise<Pedido>;
  cancelarPedido(id: string): Promise<Pedido>;
}
