// Adaptador Google Sheets API v4 multi-hoja por categoría (solo servidor, JWT RS256)

import crypto from "node:crypto";
import {
  COLUMNAS_ESTANDAR,
  mapearFilasAProductos,
  type HojaPlanillaEntrada,
} from "@/src/lib/planillas";
import { controlaStock } from "@/src/lib/stock";
import {
  IMAGEN_PLACEHOLDER,
  normalizarCategoria,
  normalizarImagenUrl,
  normalizarTextoBusqueda,
} from "@/src/lib/validacion";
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
import type {
  ModoImportacion,
  Pedido,
  Producto,
  ResultadoImportacion,
} from "@/src/types/producto";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const HOJA_PEDIDOS = "Pedidos";
const HOJAS_RESERVADAS = new Set([
  "pedidos",
  "config",
  "instrucciones",
  "ayuda",
]);
const NOMBRES_HOJA_GENERICOS = new Set([
  "hoja1",
  "sheet1",
  "productos",
  "inventario",
  "catalogo",
]);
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

function esHojaReservada(titulo: string): boolean {
  return HOJAS_RESERVADAS.has(normalizarTextoBusqueda(titulo));
}

function esNombreHojaGenerico(titulo: string): boolean {
  const norm = normalizarTextoBusqueda(titulo).replace(/[\s_-]+/g, "");
  return NOMBRES_HOJA_GENERICOS.has(norm);
}

function formatearNombreHojaA1(nombreHoja: string): string {
  return `'${nombreHoja.replace(/'/g, "''")}'`;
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

async function obtenerAccessToken(
  cred: CredencialesGoogleSheets
): Promise<string> {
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

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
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

async function obtenerTitulosHojas(
  cred: CredencialesGoogleSheets
): Promise<string[]> {
  const token = await obtenerAccessToken(cred);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    cred.spreadsheetId
  )}?fields=sheets.properties.title`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const detalle = await res.text();
    throw new ConfiguracionRepositorioError(
      `Error al consultar hojas de Google Sheets (${res.status}): ${detalle.slice(0, 200)}`
    );
  }

  const data = (await res.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  return (data.sheets ?? [])
    .map((s) => (s.properties?.title || "").trim())
    .filter((t) => t.length > 0);
}

async function crearHojasFaltantes(
  cred: CredencialesGoogleSheets,
  titulosExistentes: string[],
  titulosRequeridos: string[]
): Promise<string[]> {
  const mapaExistentes = new Map(
    titulosExistentes.map((t) => [normalizarTextoBusqueda(t), t])
  );
  const faltantes: string[] = [];
  const resueltos: string[] = [];

  for (const requerido of titulosRequeridos) {
    const clave = normalizarTextoBusqueda(requerido);
    const existente = mapaExistentes.get(clave);
    if (existente) {
      resueltos.push(existente);
    } else {
      faltantes.push(requerido);
      resueltos.push(requerido);
      mapaExistentes.set(clave, requerido);
    }
  }

  if (faltantes.length > 0) {
    const token = await obtenerAccessToken(cred);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      cred.spreadsheetId
    )}:batchUpdate`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: faltantes.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      const detalle = await res.text();
      throw new ConfiguracionRepositorioError(
        `Error al crear hojas en Google Sheets (${res.status}): ${detalle.slice(0, 200)}`
      );
    }
  }

  return resueltos;
}

async function leerRango(
  cred: CredencialesGoogleSheets,
  rango: string
): Promise<string[][]> {
  const token = await obtenerAccessToken(cred);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    cred.spreadsheetId
  )}/values/${encodeURIComponent(rango)}?valueRenderOption=FORMULA`;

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
  return data.values.map((fila) =>
    fila.map((celda) => String(celda ?? "").trim())
  );
}

async function reemplazarHoja(
  cred: CredencialesGoogleSheets,
  nombreHoja: string,
  filas: Array<Array<string | number | boolean>>
): Promise<void> {
  const token = await obtenerAccessToken(cred);
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    cred.spreadsheetId
  )}/values`;
  const hojaEscapada = formatearNombreHojaA1(nombreHoja);

  const clearRes = await fetch(
    `${baseUrl}/${encodeURIComponent(`${hojaEscapada}!A:Z`)}:clear`,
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
    `${baseUrl}/${encodeURIComponent(`${hojaEscapada}!A1`)}?valueInputOption=RAW`,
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

function serializarProductos(
  productos: Producto[]
): Array<Array<string | number>> {
  return [
    [...COLUMNAS_ESTANDAR],
    ...productos.map((p) => {
      const tieneControl = controlaStock(p);
      return [
        p.id,
        p.sku ?? "",
        p.nombre,
        p.categoria,
        p.subcategoria ?? "",
        p.marca ?? "",
        p.precio,
        tieneControl ? p.stock : "",
        tieneControl ? "true" : "false",
        p.disponible ? "true" : "false",
        p.destacado ? "true" : "false",
        p.descripcionCorta ?? "",
        p.descripcionLarga ?? "",
        p.imagenUrl || IMAGEN_PLACEHOLDER,
      ];
    }),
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
        observaciones: cliente.observaciones
          ? String(cliente.observaciones)
          : undefined,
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
    const titulos = await obtenerTitulosHojas(cred);
    const hojasProductos = titulos.filter((t) => !esHojaReservada(t));
    if (hojasProductos.length === 0) return [];

    const rangos = await Promise.all(
      hojasProductos.map(async (titulo) => ({
        titulo,
        filas: await leerRango(cred, `${formatearNombreHojaA1(titulo)}!A1:Z`),
      }))
    );

    const productos: Producto[] = [];
    const totalHojas = hojasProductos.length;

    for (const { titulo, filas } of rangos) {
      if (filas.length <= 1) continue;

      const categoriaPorDefecto =
        totalHojas === 1 && esNombreHojaGenerico(titulo)
          ? undefined
          : normalizarCategoria(titulo);

      let mapeo;
      try {
        mapeo = mapearFilasAProductos(filas, {
          categoriaPorDefecto,
          nombreHoja: titulo,
        });
      } catch {
        continue;
      }

      mapeo.items.forEach((item, idx) => {
        if (!item.nombre) return;
        const id =
          item.id ||
          `prod-gs-${normalizarTextoBusqueda(titulo).replace(/[^a-z0-9]/g, "") || "cat"}-${idx + 1}`;

        productos.push({
          id,
          sku: item.sku,
          nombre: item.nombre,
          categoria: item.categoria || categoriaPorDefecto || "General",
          subcategoria: item.subcategoria,
          marca: item.marca,
          precio: item.precio,
          stock: item.stock,
          stockControlado: item.stockControlado,
          disponible: item.disponible ?? true,
          destacado: item.destacado ?? false,
          descripcionCorta: item.descripcionCorta ?? "",
          descripcionLarga:
            item.descripcionLarga || item.descripcionCorta || "",
          imagenUrl: normalizarImagenUrl(item.imagenUrl || IMAGEN_PLACEHOLDER),
        });
      });
    }

    return productos;
  }

  private async escribirProductosPorCategoria(
    cred: CredencialesGoogleSheets,
    productos: Producto[]
  ): Promise<void> {
    const titulosExistentes = await obtenerTitulosHojas(cred);
    const hojasProductosExistentes = titulosExistentes.filter(
      (t) => !esHojaReservada(t)
    );

    const grupos = new Map<string, { nombre: string; items: Producto[] }>();
    for (const prod of productos) {
      const catLimpia =
        normalizarCategoria(prod.categoria || "General") || "General";
      const clave = normalizarTextoBusqueda(catLimpia);
      const grupo = grupos.get(clave);
      if (grupo) {
        grupo.items.push(prod);
      } else {
        grupos.set(clave, { nombre: catLimpia, items: [prod] });
      }
    }

    const titulosRequeridos = Array.from(grupos.values()).map((g) => g.nombre);
    const nombresEnSheet =
      titulosRequeridos.length > 0
        ? await crearHojasFaltantes(cred, titulosExistentes, titulosRequeridos)
        : [];

    const clavesEscritas = new Set<string>();

    const gruposArray = Array.from(grupos.values());
    for (let i = 0; i < gruposArray.length; i++) {
      const nombreSheet = nombresEnSheet[i];
      clavesEscritas.add(normalizarTextoBusqueda(nombreSheet));
      await reemplazarHoja(
        cred,
        nombreSheet,
        serializarProductos(gruposArray[i].items)
      );
    }

    // Limpia hojas de categoría previas que quedaron vacías
    for (const hojaPrevia of hojasProductosExistentes) {
      if (!clavesEscritas.has(normalizarTextoBusqueda(hojaPrevia))) {
        await reemplazarHoja(cred, hojaPrevia, [[...COLUMNAS_ESTANDAR]]);
      }
    }
  }

  private async leerPedidos(): Promise<Pedido[]> {
    const cred = obtenerCredenciales();
    const titulos = await obtenerTitulosHojas(cred);
    const hojaPedidos = titulos.find(
      (t) => normalizarTextoBusqueda(t) === "pedidos"
    );
    if (!hojaPedidos) return [];

    const filas = await leerRango(
      cred,
      `${formatearNombreHojaA1(hojaPedidos)}!A1:H`
    );
    if (filas.length <= 1) return [];

    const pedidos: Pedido[] = [];
    for (const fila of filas.slice(1)) {
      const ped = parsearPedidoFila(fila);
      if (ped) pedidos.push(ped);
    }
    return pedidos;
  }

  private async escribirPedidos(
    cred: CredencialesGoogleSheets,
    pedidos: Pedido[]
  ): Promise<void> {
    const titulos = await obtenerTitulosHojas(cred);
    const [hojaPedidos] = await crearHojasFaltantes(cred, titulos, [
      HOJA_PEDIDOS,
    ]);
    await reemplazarHoja(cred, hojaPedidos, serializarPedidos(pedidos));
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
      await this.escribirProductosPorCategoria(cred, lista);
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
      await this.escribirProductosPorCategoria(cred, lista);
      return actualizado;
    });
  }

  async actualizarStockProducto(id: string, stock: number): Promise<Producto> {
    return this.modificarProducto({ id, stock });
  }

  async eliminarProducto(id: string): Promise<void> {
    return ejecutarEnColaSheets(async () => {
      const idLimpio = (id || "").trim();
      if (!idLimpio) {
        throw new ValidacionError("El ID del producto es obligatorio.");
      }

      const cred = obtenerCredenciales();
      const productos = await this.leerProductos();
      const restantes = productos.filter((p) => p.id !== idLimpio);
      if (restantes.length === productos.length) {
        throw new NoEncontradoError(`No se encontró el producto '${idLimpio}'.`);
      }
      await this.escribirProductosPorCategoria(cred, restantes);
    });
  }

  async importarFilasProductos(
    filas: string[][],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion> {
    return ejecutarEnColaSheets(async () => {
      const cred = obtenerCredenciales();
      const productos = await this.leerProductos();
      const { productosActualizados, resultado } =
        aplicarImportacionSobreProductos(productos, filas, modo);
      await this.escribirProductosPorCategoria(cred, productosActualizados);
      return resultado;
    });
  }

  async importarHojasProductos(
    hojas: HojaPlanillaEntrada[],
    modo: ModoImportacion
  ): Promise<ResultadoImportacion> {
    return ejecutarEnColaSheets(async () => {
      const cred = obtenerCredenciales();
      const productos = await this.leerProductos();
      const { productosActualizados, resultado } =
        aplicarImportacionSobreHojas(productos, hojas, modo);
      await this.escribirProductosPorCategoria(cred, productosActualizados);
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
      await this.escribirPedidos(cred, [nuevoPedido, ...pedidos]);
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

      await this.escribirProductosPorCategoria(cred, productosActualizados);
      await this.escribirPedidos(cred, pedidosActualizados);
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

      await this.escribirProductosPorCategoria(cred, productosActualizados);
      await this.escribirPedidos(cred, pedidosActualizados);
      return pedidoActualizado;
    });
  }
}
