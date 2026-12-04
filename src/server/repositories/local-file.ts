// Repositorio local en archivos JSON (data/productos.json, data/pedidos.json) y espejo bidireccional data/catalogo.xlsx
// Serializa operaciones en memoria y escribe de forma atómica con archivo temporal único.

import { promises as fs } from "node:fs";
import path from "node:path";
import { productosIniciales } from "@/src/data/productos-ejemplo";
import type { HojaPlanillaEntrada } from "@/src/lib/planillas";
import {
  generarXlsxProductos,
  leerFilasXlsx,
} from "@/src/server/planillas-xlsx";
import {
  aplicarImportacionSobreHojas,
  aplicarImportacionSobreProductos,
  aplicarModificacionProducto,
  cancelarPedidoSobreEstado,
  confirmarPedidoSobreEstado,
  construirNuevoProducto,
  crearPedidoSobreEstado,
  filtrarPedidos,
  filtrarProductos,
} from "@/src/server/repositories/reglas";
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
import type {
  ModoImportacion,
  Pedido,
  Producto,
  ResultadoImportacion,
} from "@/src/types/producto";

const PRODUCTOS_NOMBRE = "productos.json";
const PEDIDOS_NOMBRE = "pedidos.json";
const CATALOGO_XLSX_NOMBRE = "catalogo.xlsx";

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

function obtenerRutaData(nombreArchivo: string): string {
  return path.join(process.cwd(), "data", nombreArchivo);
}

async function escribirBufferAtomico(
  archivo: string,
  buffer: Buffer
): Promise<void> {
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  const temporal = `${archivo}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2)}.tmp`;

  try {
    await fs.writeFile(temporal, buffer);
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

async function escribirJsonAtomico(
  archivo: string,
  contenido: unknown
): Promise<void> {
  const payload = Buffer.from(JSON.stringify(contenido, null, 2), "utf8");
  await escribirBufferAtomico(archivo, payload);
}

async function escribirCatalogoXlsxAtomico(
  productos: Producto[],
  pedidos: Pedido[]
): Promise<void> {
  const xlsxFile = obtenerRutaData(CATALOGO_XLSX_NOMBRE);
  const buffer = await generarXlsxProductos(productos, pedidos);
  await escribirBufferAtomico(xlsxFile, buffer);
}

async function leerJsonArray<T>(archivo: string): Promise<T[]> {
  const crudo = await fs.readFile(archivo, "utf8");
  const parseado = JSON.parse(crudo);
  return Array.isArray(parseado) ? parseado : [];
}

async function asegurarArchivosIniciales(): Promise<void> {
  if (globalLockRef.__catalogoLocalInitPromise) {
    return globalLockRef.__catalogoLocalInitPromise;
  }

  const tareaInit = (async () => {
    const dataDir = path.join(process.cwd(), "data");
    const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
    const pedidosFile = obtenerRutaData(PEDIDOS_NOMBRE);
    const xlsxFile = obtenerRutaData(CATALOGO_XLSX_NOMBRE);
    await fs.mkdir(dataDir, { recursive: true });

    let productosParaXlsx: Producto[] | null = null;
    let pedidosParaXlsx: Pedido[] | null = null;

    try {
      await fs.access(productosFile);
    } catch {
      const semilla = filtrarProductos(productosIniciales);
      await escribirJsonAtomico(productosFile, semilla);
      productosParaXlsx = semilla;
    }

    try {
      await fs.access(pedidosFile);
    } catch {
      await escribirJsonAtomico(pedidosFile, []);
      pedidosParaXlsx = [];
    }

    try {
      await fs.access(xlsxFile);
    } catch {
      const productos =
        productosParaXlsx ?? (await leerJsonArray<Producto>(productosFile));
      const pedidos =
        pedidosParaXlsx ?? (await leerJsonArray<Pedido>(pedidosFile));
      await escribirCatalogoXlsxAtomico(productos, pedidos);
    }
  })().finally(() => {
    globalLockRef.__catalogoLocalInitPromise = null;
  });

  globalLockRef.__catalogoLocalInitPromise = tareaInit;
  return tareaInit;
}

async function leerProductosArchivo(): Promise<Producto[]> {
  await asegurarArchivosIniciales();
  return leerJsonArray<Producto>(obtenerRutaData(PRODUCTOS_NOMBRE));
}

async function leerPedidosArchivo(): Promise<Pedido[]> {
  await asegurarArchivosIniciales();
  return leerJsonArray<Pedido>(obtenerRutaData(PEDIDOS_NOMBRE));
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
      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);
      const nuevo = construirNuevoProducto(datos, productos);
      const actualizados = [nuevo, ...productos];
      await escribirJsonAtomico(productosFile, actualizados);
      await escribirCatalogoXlsxAtomico(actualizados, pedidos);
      return nuevo;
    });
  }

  async modificarProducto(datos: ModificarProductoInput): Promise<Producto> {
    return ejecutarEnCola(async () => {
      const id = typeof datos.id === "string" ? datos.id.trim() : "";
      if (!id) {
        throw new ValidacionError(
          "El ID del producto es obligatorio para modificar."
        );
      }

      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);
      const indice = productos.findIndex((p) => p.id === id);
      if (indice === -1) {
        throw new NoEncontradoError(`No se encontró el producto '${id}'.`);
      }

      const actualizado = aplicarModificacionProducto(
        productos[indice],
        datos,
        productos
      );
      const lista = productos.map((p, idx) =>
        idx === indice ? actualizado : p
      );
      await escribirJsonAtomico(productosFile, lista);
      await escribirCatalogoXlsxAtomico(lista, pedidos);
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
        throw new ValidacionError(
          "El ID del producto es obligatorio para eliminar."
        );
      }

      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);
      const restantes = productos.filter((p) => p.id !== idLimpio);
      if (restantes.length === productos.length) {
        throw new NoEncontradoError(`No se encontró el producto '${idLimpio}'.`);
      }
      await escribirJsonAtomico(productosFile, restantes);
      await escribirCatalogoXlsxAtomico(restantes, pedidos);
    });
  }

  async importarFilasProductos(
    filas: string[][],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion> {
    return ejecutarEnCola(async () => {
      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);
      const { productosActualizados, resultado } =
        aplicarImportacionSobreProductos(productos, filas, modo);
      await escribirJsonAtomico(productosFile, productosActualizados);
      await escribirCatalogoXlsxAtomico(productosActualizados, pedidos);
      return resultado;
    });
  }

  async importarHojasProductos(
    hojas: HojaPlanillaEntrada[],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion> {
    return ejecutarEnCola(async () => {
      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);
      const { productosActualizados, resultado } =
        aplicarImportacionSobreHojas(productos, hojas, modo);
      await escribirJsonAtomico(productosFile, productosActualizados);
      await escribirCatalogoXlsxAtomico(productosActualizados, pedidos);
      return resultado;
    });
  }

  async sincronizarDesdeExcelLocal(
    modo: ModoImportacion = "reemplazar"
  ): Promise<ResultadoImportacion> {
    return ejecutarEnCola(async () => {
      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const xlsxFile = obtenerRutaData(CATALOGO_XLSX_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);

      let buffer: Buffer;
      try {
        buffer = await fs.readFile(xlsxFile);
      } catch {
        throw new NoEncontradoError(
          "No se encontró el archivo local data/catalogo.xlsx."
        );
      }

      const hojas = await leerFilasXlsx(buffer);
      const { productosActualizados, resultado } =
        aplicarImportacionSobreHojas(productos, hojas, modo);

      await escribirJsonAtomico(productosFile, productosActualizados);
      await escribirCatalogoXlsxAtomico(productosActualizados, pedidos);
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
      const pedidosFile = obtenerRutaData(PEDIDOS_NOMBRE);
      const [productos, pedidos] = await Promise.all([
        leerProductosArchivo(),
        leerPedidosArchivo(),
      ]);

      const nuevoPedido = crearPedidoSobreEstado(productos, pedidos, datos);
      const pedidosActualizados = [nuevoPedido, ...pedidos];
      await escribirJsonAtomico(pedidosFile, pedidosActualizados);
      await escribirCatalogoXlsxAtomico(productos, pedidosActualizados);
      return nuevoPedido;
    });
  }

  async confirmarPedido(id: string): Promise<Pedido> {
    return ejecutarEnCola(async () => {
      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const pedidosFile = obtenerRutaData(PEDIDOS_NOMBRE);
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
      await escribirCatalogoXlsxAtomico(
        productosActualizados,
        pedidosActualizados
      );

      return pedidoActualizado;
    });
  }

  async cancelarPedido(id: string): Promise<Pedido> {
    return ejecutarEnCola(async () => {
      const productosFile = obtenerRutaData(PRODUCTOS_NOMBRE);
      const pedidosFile = obtenerRutaData(PEDIDOS_NOMBRE);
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
      await escribirCatalogoXlsxAtomico(
        productosActualizados,
        pedidosActualizados
      );

      return pedidoActualizado;
    });
  }
}
