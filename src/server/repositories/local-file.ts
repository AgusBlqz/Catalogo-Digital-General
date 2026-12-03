// Repositorio local en archivos JSON (data/productos.json y data/pedidos.json)
// Serializa operaciones en memoria y escribe de forma atómica con archivo temporal único.

import { promises as fs } from "node:fs";
import path from "node:path";
import { productosIniciales } from "@/src/data/productos-ejemplo";
import type {
  ModoImportacion,
  Pedido,
  Producto,
  ResultadoImportacion,
} from "@/src/types/producto";
import {
  NoEncontradoError,
  ValidacionError,
  type CrearPedidoInput,
  type CrearProductoInput,
  type FiltroPedidosRepo,
  type FiltroProductosRepo,
  type ModificarProductoInput,
  type RepositorioCatalogo,
} from "@/src/server/repositories/types";
import {
  aplicarImportacionSobreProductos,
  aplicarModificacionProducto,
  cancelarPedidoSobreEstado,
  confirmarPedidoSobreEstado,
  construirNuevoProducto,
  crearPedidoSobreEstado,
  filtrarPedidos,
  filtrarProductos,
} from "@/src/server/repositories/reglas";

const PRODUCTOS_NOMBRE = "productos.json";
const PEDIDOS_NOMBRE = "pedidos.json";

const globalLockRef = globalThis as typeof globalThis & {
  __catalogoLocalRepoQueue?: Promise<unknown>;
  __catalogoLocalInitPromise?: Promise<void> | null;
};

function ejecutarEnCola<T>(tarea: () => Promise<T>): Promise<T> {
  const previa = globalLockRef.__catalogoLocalRepoQueue ?? Promise.resolve();
  const siguiente = previa.then(tarea, tarea);
  globalLockRef.__catalogoLocalRepoQueue = siguiente.catch(() => undefined);
  return siguiente;
}

async function escribirJsonAtomico(archivo: string, contenido: unknown): Promise<void> {
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  const temporal = `${archivo}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  const payload = JSON.stringify(contenido, null, 2);

  try {
    await fs.writeFile(temporal, payload, "utf8");
    await fs.rename(temporal, archivo);
  } catch (error) {
    try {
      await fs.unlink(temporal);
    } catch {
      // Ignora error al limpiar temporal si no llegó a crearse
    }
    throw error;
  }
}

async function asegurarArchivosIniciales(): Promise<void> {
  if (globalLockRef.__catalogoLocalInitPromise) {
    return globalLockRef.__catalogoLocalInitPromise;
  }

  const tareaInit = (async () => {
    const dataDir = path.join(process.cwd(), "data");
    const productosFile = path.join(process.cwd(), "data", PRODUCTOS_NOMBRE);
    const pedidosFile = path.join(process.cwd(), "data", PEDIDOS_NOMBRE);
    await fs.mkdir(dataDir, { recursive: true });

    try {
      await fs.access(productosFile);
    } catch {
      const semilla = filtrarProductos(productosIniciales);
      await escribirJsonAtomico(productosFile, semilla);
    }

    try {
      await fs.access(pedidosFile);
    } catch {
      await escribirJsonAtomico(pedidosFile, []);
    }
  })().finally(() => {
    globalLockRef.__catalogoLocalInitPromise = null;
  });

  globalLockRef.__catalogoLocalInitPromise = tareaInit;
  return tareaInit;
}

async function leerProductosArchivo(): Promise<Producto[]> {
  await asegurarArchivosIniciales();
  const crudo = await fs.readFile(
    path.join(process.cwd(), "data", PRODUCTOS_NOMBRE),
    "utf8"
  );
  const parseado = JSON.parse(crudo);
  return Array.isArray(parseado) ? parseado : [];
}

async function leerPedidosArchivo(): Promise<Pedido[]> {
  await asegurarArchivosIniciales();
  const crudo = await fs.readFile(
    path.join(process.cwd(), "data", PEDIDOS_NOMBRE),
    "utf8"
  );
  const parseado = JSON.parse(crudo);
  return Array.isArray(parseado) ? parseado : [];
}

export class LocalFileRepository implements RepositorioCatalogo {
  async obtenerProductos(filtro?: FiltroProductosRepo): Promise<Producto[]> {
    return ejecutarEnCola(async () => {
      const productos = await leerProductosArchivo();
      return filtrarProductos(productos, filtro);
    });
  }

  async obtenerProductoPorId(id: string): Promise<Producto | null> {
    return ejecutarEnCola(async () => {
      const productos = await leerProductosArchivo();
      const encontrado = productos.find((p) => p.id === id);
      return encontrado ? filtrarProductos([encontrado])[0] : null;
    });
  }

  async crearProducto(datos: CrearProductoInput): Promise<Producto> {
    return ejecutarEnCola(async () => {
      const productosFile = path.join(process.cwd(), "data", PRODUCTOS_NOMBRE);
      const productos = await leerProductosArchivo();
      const nuevo = construirNuevoProducto(datos, productos);
      const actualizados = [nuevo, ...productos];
      await escribirJsonAtomico(productosFile, actualizados);
      return nuevo;
    });
  }

  async modificarProducto(datos: ModificarProductoInput): Promise<Producto> {
    return ejecutarEnCola(async () => {
      const id = typeof datos.id === "string" ? datos.id.trim() : "";
      if (!id) {
        throw new ValidacionError("El ID del producto es obligatorio para modificar.");
      }

      const productosFile = path.join(process.cwd(), "data", PRODUCTOS_NOMBRE);
      const productos = await leerProductosArchivo();
      const indice = productos.findIndex((p) => p.id === id);
      if (indice === -1) {
        throw new NoEncontradoError(`No se encontró el producto '${id}'.`);
      }

      const actualizado = aplicarModificacionProducto(
        productos[indice],
        datos,
        productos
      );
      const lista = productos.map((p, idx) => (idx === indice ? actualizado : p));
      await escribirJsonAtomico(productosFile, lista);
      return actualizado;
    });
  }

  async actualizarStockProducto(id: string, stock: number): Promise<Producto> {
    return this.modificarProducto({ id, stock });
  }

  async eliminarProducto(id: string): Promise<void> {
    return ejecutarEnCola(async () => {
      const idLimpio = (id || "").trim();
      if (!idLimpio) {
        throw new ValidacionError("El ID del producto es obligatorio para eliminar.");
      }

      const productosFile = path.join(process.cwd(), "data", PRODUCTOS_NOMBRE);
      const productos = await leerProductosArchivo();
      const restantes = productos.filter((p) => p.id !== idLimpio);
      if (restantes.length === productos.length) {
        throw new NoEncontradoError(`No se encontró el producto '${idLimpio}'.`);
      }
      await escribirJsonAtomico(productosFile, restantes);
    });
  }

  async importarFilasProductos(
    filas: string[][],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion> {
    return ejecutarEnCola(async () => {
      const productosFile = path.join(process.cwd(), "data", PRODUCTOS_NOMBRE);
      const productos = await leerProductosArchivo();
      const { productosActualizados, resultado } = aplicarImportacionSobreProductos(
        productos,
        filas,
        modo
      );
      await escribirJsonAtomico(productosFile, productosActualizados);
      return resultado;
    });
  }

  async obtenerPedidos(filtro?: FiltroPedidosRepo): Promise<Pedido[]> {
    return ejecutarEnCola(async () => {
      const pedidos = await leerPedidosArchivo();
      return filtrarPedidos(pedidos, filtro);
    });
  }

  async crearPedido(datos: CrearPedidoInput): Promise<Pedido> {
    return ejecutarEnCola(async () => {
      const pedidosFile = path.join(process.cwd(), "data", PEDIDOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);

      const nuevoPedido = crearPedidoSobreEstado(productos, pedidos, datos);
      const pedidosActualizados = [nuevoPedido, ...pedidos];
      await escribirJsonAtomico(pedidosFile, pedidosActualizados);
      return nuevoPedido;
    });
  }

  async confirmarPedido(id: string): Promise<Pedido> {
    return ejecutarEnCola(async () => {
      const productosFile = path.join(process.cwd(), "data", PRODUCTOS_NOMBRE);
      const pedidosFile = path.join(process.cwd(), "data", PEDIDOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);

      const { pedidoActualizado, productosActualizados, pedidosActualizados } =
        confirmarPedidoSobreEstado(productos, pedidos, id);

      await escribirJsonAtomico(productosFile, productosActualizados);
      try {
        await escribirJsonAtomico(pedidosFile, pedidosActualizados);
      } catch (err) {
        await escribirJsonAtomico(productosFile, productos);
        throw err;
      }

      return pedidoActualizado;
    });
  }

  async cancelarPedido(id: string): Promise<Pedido> {
    return ejecutarEnCola(async () => {
      const productosFile = path.join(process.cwd(), "data", PRODUCTOS_NOMBRE);
      const pedidosFile = path.join(process.cwd(), "data", PEDIDOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);

      const { pedidoActualizado, productosActualizados, pedidosActualizados } =
        cancelarPedidoSobreEstado(productos, pedidos, id);

      await escribirJsonAtomico(productosFile, productosActualizados);
      try {
        await escribirJsonAtomico(pedidosFile, pedidosActualizados);
      } catch (err) {
        await escribirJsonAtomico(productosFile, productos);
        throw err;
      }

      return pedidoActualizado;
    });
  }
}
