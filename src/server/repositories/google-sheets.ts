// Adaptador Google Sheets API v4 (solo servidor, autenticación con cuenta de servicio JWT RS256)

import crypto from "node:crypto";
import type {
  ModoImportacion,
  Pedido,
  Producto,
  ResultadoImportacion,
} from "@/src/types/producto";
import { COLUMNAS_ESTANDAR, parsearNumero } from "@/src/lib/planillas";
import { IMAGEN_PLACEHOLDER, normalizarImagenUrl } from "@/src/lib/validacion";
import {
  ConfiguracionRepositorioError,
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

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const HOJA_PRODUCTOS = "Productos";
const HOJA_PEDIDOS = "Pedidos";
const COLUMNAS_PEDIDOS = [
  "id",
  "fechaCreacion",
  "fechaConfirmacion",
  "fechaCancelacion",
  "estado",
  "total",
  "clienteJson",
  "itemsJson",
] as const;

interface CredencialesGoogleSheets {
  spreadsheetId: string;
  clientEmail: string;
  privateKey: string;
}

interface CacheToken {
  accessToken: string;
  expiraEnMs: number;
}

const globalSheetsRef = globalThis as typeof globalThis & {
  __catalogoSheetsQueue?: Promise<unknown>;
  __catalogoSheetsToken?: CacheToken;
};

function ejecutarEnColaSheets<T>(tarea: () => Promise<T>): Promise<T> {
  const previa = globalSheetsRef.__catalogoSheetsQueue ?? Promise.resolve();
  const siguiente = previa.then(tarea, tarea);
  globalSheetsRef.__catalogoSheetsQueue = siguiente.catch(() => undefined);
  return siguiente;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function obtenerCredenciales(): CredencialesGoogleSheets {
  const spreadsheetId = (process.env.GOOGLE_SHEETS_SPREADSHEET_ID || "").trim();
  const clientEmail = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "").trim();
  const rawKey = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "").trim();
  const privateKey = rawKey.replace(/\\n/g, "\n");

  if (!spreadsheetId || !clientEmail || !privateKey) {
    throw new ConfiguracionRepositorioError(
      "DATA_PROVIDER=google-sheets requiere configurar GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL y GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY en el servidor."
    );
  }

  return { spreadsheetId, clientEmail, privateKey };
}

async function obtenerAccessToken(cred: CredencialesGoogleSheets): Promise<string> {
  const cache = globalSheetsRef.__catalogoSheetsToken;
  if (cache && cache.expiraEnMs > Date.now() + 60_000) {
    return cache.accessToken;
  }

  const ahoraSeg = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64Url(
    JSON.stringify({
      iss: cred.clientEmail,
      scope: SHEETS_SCOPE,
      aud: OAUTH_TOKEN_URL,
      exp: ahoraSeg + 3600,
      iat: ahoraSeg,
    })
  );

  const firma = crypto
    .createSign("RSA-SHA256")
    .update(`${header}.${payload}`)
    .sign(cred.privateKey);
  const jwt = `${header}.${payload}.${base64Url(firma)}`;

  const res = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const detalle = await res.text();
    throw new ConfiguracionRepositorioError(
      `No se pudo autenticar contra Google OAuth (${res.status}): ${detalle.slice(0, 200)}`
    );
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new ConfiguracionRepositorioError(
      "Google OAuth no devolvió un access_token válido."
    );
  }

  globalSheetsRef.__catalogoSheetsToken = {
    accessToken: data.access_token,
    expiraEnMs: Date.now() + (data.expires_in ?? 3600) * 1000,
  };

  return data.access_token;
}

async function leerRango(
  cred: CredencialesGoogleSheets,
  rango: string
): Promise<string[][]> {
  const token = await obtenerAccessToken(cred);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    cred.spreadsheetId
  )}/values/${encodeURIComponent(rango)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const detalle = await res.text();
    throw new ConfiguracionRepositorioError(
      `Error al leer Google Sheets (${res.status}): ${detalle.slice(0, 200)}`
    );
  }

  const data = (await res.json()) as { values?: unknown[][] };
  if (!Array.isArray(data.values)) return [];
  return data.values.map((fila) => fila.map((celda) => String(celda ?? "").trim()));
}

async function reemplazarHoja(
  cred: CredencialesGoogleSheets,
  nombreHoja: string,
  rango: string,
  filas: Array<Array<string | number | boolean>>
): Promise<void> {
  const token = await obtenerAccessToken(cred);
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    cred.spreadsheetId
  )}/values`;

  const clearRes = await fetch(
    `${baseUrl}/${encodeURIComponent(`${nombreHoja}!A:Z`)}:clear`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  if (!clearRes.ok) {
    const detalle = await clearRes.text();
    throw new ConfiguracionRepositorioError(
      `Error al limpiar hoja '${nombreHoja}' (${clearRes.status}): ${detalle.slice(0, 200)}`
    );
  }

  const putRes = await fetch(
    `${baseUrl}/${encodeURIComponent(rango)}?valueInputOption=RAW`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: filas }),
      cache: "no-store",
    }
  );

  if (!putRes.ok) {
    const detalle = await putRes.text();
    throw new ConfiguracionRepositorioError(
      `Error al escribir hoja '${nombreHoja}' (${putRes.status}): ${detalle.slice(0, 200)}`
    );
  }
}

function parsearProductoFila(celdas: string[], indice: number): Producto | null {
  const nombre = (celdas[2] || "").trim();
  const id = (celdas[0] || "").trim() || `prod-gs-${indice}`;
  if (!nombre) return null;

  const precio = Math.max(0, parsearNumero(celdas[6], 0));
  const stock = Math.max(0, Math.floor(parsearNumero(celdas[7], 0)));
  const dispRaw = (celdas[8] || "").toLowerCase();
  const destRaw = (celdas[9] || "").toLowerCase();

  return {
    id,
    sku: (celdas[1] || "").trim() || undefined,
    nombre,
    categoria: (celdas[3] || "").trim() || "General",
    subcategoria: (celdas[4] || "").trim() || undefined,
    marca: (celdas[5] || "").trim() || undefined,
    precio,
    stock,
    disponible: dispRaw === "" ? true : ["true", "1", "si", "sí"].includes(dispRaw),
    destacado: ["true", "1", "si", "sí"].includes(destRaw),
    descripcionCorta: (celdas[10] || "").trim(),
    descripcionLarga: (celdas[11] || "").trim() || (celdas[10] || "").trim(),
    imagenUrl: normalizarImagenUrl(celdas[12] || IMAGEN_PLACEHOLDER),
  };
}

function serializarProductos(productos: Producto[]): Array<Array<string | number>> {
  return [
    [...COLUMNAS_ESTANDAR],
    ...productos.map((p) => [
      p.id,
      p.sku ?? "",
      p.nombre,
      p.categoria,
      p.subcategoria ?? "",
      p.marca ?? "",
      p.precio,
      p.stock,
      p.disponible ? "true" : "false",
      p.destacado ? "true" : "false",
      p.descripcionCorta ?? "",
      p.descripcionLarga ?? "",
      p.imagenUrl || IMAGEN_PLACEHOLDER,
    ]),
  ];
}

function parsearPedidoFila(celdas: string[]): Pedido | null {
  const id = (celdas[0] || "").trim();
  if (!id) return null;

  try {
    const cliente = JSON.parse(celdas[6] || "{}");
    const items = JSON.parse(celdas[7] || "[]");
    const estadoRaw = (celdas[4] || "Pendiente").trim();
    const estado =
      estadoRaw === "Confirmado" || estadoRaw === "Cancelado"
        ? estadoRaw
        : "Pendiente";

    return {
      id,
      fechaCreacion: celdas[1] || new Date().toISOString(),
      fechaConfirmacion: celdas[2] || undefined,
      fechaCancelacion: celdas[3] || undefined,
      estado,
      total: Number(celdas[5] || 0),
      cliente: {
        nombre: String(cliente.nombre || "Sin nombre"),
        direccion: cliente.direccion ? String(cliente.direccion) : undefined,
        observaciones: cliente.observaciones ? String(cliente.observaciones) : undefined,
      },
      items: Array.isArray(items) ? items : [],
    };
  } catch {
    return null;
  }
}

function serializarPedidos(pedidos: Pedido[]): Array<Array<string | number>> {
  return [
    [...COLUMNAS_PEDIDOS],
    ...pedidos.map((p) => [
      p.id,
      p.fechaCreacion,
      p.fechaConfirmacion ?? "",
      p.fechaCancelacion ?? "",
      p.estado,
      p.total,
      JSON.stringify(p.cliente),
      JSON.stringify(p.items),
    ]),
  ];
}

export class GoogleSheetsRepository implements RepositorioCatalogo {
  private async leerProductos(): Promise<Producto[]> {
    const cred = obtenerCredenciales();
    const filas = await leerRango(cred, `${HOJA_PRODUCTOS}!A1:M`);
    if (filas.length <= 1) return [];

    const productos: Producto[] = [];
    filas.slice(1).forEach((fila, idx) => {
      const prod = parsearProductoFila(fila, idx + 1);
      if (prod) productos.push(prod);
    });
    return productos;
  }

  private async leerPedidos(): Promise<Pedido[]> {
    const cred = obtenerCredenciales();
    const filas = await leerRango(cred, `${HOJA_PEDIDOS}!A1:H`);
    if (filas.length <= 1) return [];

    const pedidos: Pedido[] = [];
    for (const fila of filas.slice(1)) {
      const ped = parsearPedidoFila(fila);
      if (ped) pedidos.push(ped);
    }
    return pedidos;
  }

  async obtenerProductos(filtro?: FiltroProductosRepo): Promise<Producto[]> {
    const productos = await this.leerProductos();
    return filtrarProductos(productos, filtro);
  }

  async obtenerProductoPorId(id: string): Promise<Producto | null> {
    const productos = await this.leerProductos();
    const encontrado = productos.find((p) => p.id === id);
    return encontrado ? filtrarProductos([encontrado])[0] : null;
  }

  async crearProducto(datos: CrearProductoInput): Promise<Producto> {
    return ejecutarEnColaSheets(async () => {
      const cred = obtenerCredenciales();
      const productos = await this.leerProductos();
      const nuevo = construirNuevoProducto(datos, productos);
      const lista = [nuevo, ...productos];
      await reemplazarHoja(cred, HOJA_PRODUCTOS, `${HOJA_PRODUCTOS}!A1`, serializarProductos(lista));
      return nuevo;
    });
  }

  async modificarProducto(datos: ModificarProductoInput): Promise<Producto> {
    return ejecutarEnColaSheets(async () => {
      const id = typeof datos.id === "string" ? datos.id.trim() : "";
      if (!id) throw new ValidacionError("El ID del producto es obligatorio.");

      const cred = obtenerCredenciales();
      const productos = await this.leerProductos();
      const indice = productos.findIndex((p) => p.id === id);
      if (indice === -1) throw new NoEncontradoError(`No se encontró el producto '${id}'.`);

      const actualizado = aplicarModificacionProducto(productos[indice], datos, productos);
      const lista = productos.map((p, idx) => (idx === indice ? actualizado : p));
      await reemplazarHoja(cred, HOJA_PRODUCTOS, `${HOJA_PRODUCTOS}!A1`, serializarProductos(lista));
      return actualizado;
    });
  }

  async actualizarStockProducto(id: string, stock: number): Promise<Producto> {
    return this.modificarProducto({ id, stock });
  }

  async eliminarProducto(id: string): Promise<void> {
    return ejecutarEnColaSheets(async () => {
      const idLimpio = (id || "").trim();
      if (!idLimpio) throw new ValidacionError("El ID del producto es obligatorio.");

      const cred = obtenerCredenciales();
      const productos = await this.leerProductos();
      const restantes = productos.filter((p) => p.id !== idLimpio);
      if (restantes.length === productos.length) {
        throw new NoEncontradoError(`No se encontró el producto '${idLimpio}'.`);
      }
      await reemplazarHoja(cred, HOJA_PRODUCTOS, `${HOJA_PRODUCTOS}!A1`, serializarProductos(restantes));
    });
  }

  async importarFilasProductos(
    filas: string[][],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion> {
    return ejecutarEnColaSheets(async () => {
      const cred = obtenerCredenciales();
      const productos = await this.leerProductos();
      const { productosActualizados, resultado } = aplicarImportacionSobreProductos(
        productos,
        filas,
        modo
      );
      await reemplazarHoja(
        cred,
        HOJA_PRODUCTOS,
        `${HOJA_PRODUCTOS}!A1`,
        serializarProductos(productosActualizados)
      );
      return resultado;
    });
  }

  async obtenerPedidos(filtro?: FiltroPedidosRepo): Promise<Pedido[]> {
    const pedidos = await this.leerPedidos();
    return filtrarPedidos(pedidos, filtro);
  }

  async crearPedido(datos: CrearPedidoInput): Promise<Pedido> {
    return ejecutarEnColaSheets(async () => {
      const cred = obtenerCredenciales();
      const [productos, pedidos] = await Promise.all([
        this.leerProductos(),
        this.leerPedidos(),
      ]);
      const nuevoPedido = crearPedidoSobreEstado(productos, pedidos, datos);
      await reemplazarHoja(
        cred,
        HOJA_PEDIDOS,
        `${HOJA_PEDIDOS}!A1`,
        serializarPedidos([nuevoPedido, ...pedidos])
      );
      return nuevoPedido;
    });
  }

  async confirmarPedido(id: string): Promise<Pedido> {
    return ejecutarEnColaSheets(async () => {
      const cred = obtenerCredenciales();
      const [productos, pedidos] = await Promise.all([
        this.leerProductos(),
        this.leerPedidos(),
      ]);
      const { pedidoActualizado, productosActualizados, pedidosActualizados } =
        confirmarPedidoSobreEstado(productos, pedidos, id);

      await reemplazarHoja(
        cred,
        HOJA_PRODUCTOS,
        `${HOJA_PRODUCTOS}!A1`,
        serializarProductos(productosActualizados)
      );
      await reemplazarHoja(
        cred,
        HOJA_PEDIDOS,
        `${HOJA_PEDIDOS}!A1`,
        serializarPedidos(pedidosActualizados)
      );
      return pedidoActualizado;
    });
  }

  async cancelarPedido(id: string): Promise<Pedido> {
    return ejecutarEnColaSheets(async () => {
      const cred = obtenerCredenciales();
      const [productos, pedidos] = await Promise.all([
        this.leerProductos(),
        this.leerPedidos(),
      ]);
      const { pedidoActualizado, productosActualizados, pedidosActualizados } =
        cancelarPedidoSobreEstado(productos, pedidos, id);

      await reemplazarHoja(
        cred,
        HOJA_PRODUCTOS,
        `${HOJA_PRODUCTOS}!A1`,
        serializarProductos(productosActualizados)
      );
      await reemplazarHoja(
        cred,
        HOJA_PEDIDOS,
        `${HOJA_PEDIDOS}!A1`,
        serializarPedidos(pedidosActualizados)
      );
      return pedidoActualizado;
    });
  }
}
