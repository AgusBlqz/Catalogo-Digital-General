// Utilidades puras para parseo numérico, CSV, mapeo de columnas estándar y exportación CSV

import { controlaStock } from "@/src/lib/stock";
import {
  IMAGEN_PLACEHOLDER,
  normalizarCategoria,
  normalizarTextoBusqueda,
  sanearYTransformarImagenUrl,
} from "@/src/lib/validacion";
import type {
  ErrorFilaImportacion,
  Producto,
} from "@/src/types/producto";

export const COLUMNAS_ESTANDAR = [
  "id",
  "sku",
  "nombre",
  "categoria",
  "subcategoria",
  "marca",
  "precio",
  "stock",
  "stockControlado",
  "disponible",
  "destacado",
  "descripcionCorta",
  "descripcionLarga",
  "imagenUrl",
] as const;

export type ColumnaEstandar = (typeof COLUMNAS_ESTANDAR)[number];

const ALIAS_COLUMNAS: Record<ColumnaEstandar, string[]> = {
  id: ["id", "identificador"],
  sku: ["sku", "codigo", "cod", "codigobarras", "codigointerno"],
  nombre: ["nombre", "producto", "titulo", "articulo"],
  categoria: ["categoria", "rubro", "tipo", "linea"],
  subcategoria: ["subcategoria", "subrubro"],
  marca: ["marca", "fabricante", "brand"],
  precio: ["precio", "valor", "importe", "preciounitario"],
  stock: ["stock", "cantidad", "disponibles", "existencias", "unidades"],
  stockControlado: [
    "stockcontrolado",
    "controlarstock",
    "controlstock",
    "controlastock",
    "llevastock",
  ],
  disponible: ["disponible", "activo", "habilitado", "publicado"],
  destacado: ["destacado", "bestseller", "vitrina"],
  descripcionCorta: ["descripcioncorta", "descripcion", "detalle", "resumen"],
  descripcionLarga: ["descripcionlarga", "detallada", "notas", "detallecompleto"],
  imagenUrl: ["imagenurl", "imagen", "foto", "url", "urlimagen", "linkimagen"],
};

function normalizarNombreColumna(encabezado: string): string {
  return normalizarTextoBusqueda(encabezado).replace(/[\s_-]+/g, "");
}

function limpiarCelda(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  return String(valor).trim();
}

/**
 * Parsea números tolerando formato local argentino/español e internacional:
 * - "15.000" -> 15000
 * - "15,000" -> 15000
 * - "15.000,50" -> 15000.5
 * - "15000.50" -> 15000.5
 * - "1.250.000" -> 1250000
 */
export function parsearNumero(valor: unknown, defecto: number = 0): number {
  if (typeof valor === "number") {
    return Number.isFinite(valor) ? valor : defecto;
  }

  const textoOriginal = limpiarCelda(valor);
  if (!textoOriginal) return defecto;

  const sinMoneda = textoOriginal
    .replace(/^(?:ARS|USD|EUR|\$|€|£|\s)+/gi, "")
    .replace(/\s+/g, "");

  if (!/^-?[0-9.,]+$/.test(sinMoneda)) {
    return defecto;
  }

  const tienePunto = sinMoneda.includes(".");
  const tieneComa = sinMoneda.includes(",");
  let normalizado = sinMoneda;

  if (tienePunto && tieneComa) {
    const ultimoPunto = sinMoneda.lastIndexOf(".");
    const ultimaComa = sinMoneda.lastIndexOf(",");
    if (ultimaComa > ultimoPunto) {
      normalizado = sinMoneda.replace(/\./g, "").replace(",", ".");
    } else {
      normalizado = sinMoneda.replace(/,/g, "");
    }
  } else if (tienePunto) {
    const puntos = (sinMoneda.match(/\./g) || []).length;
    if (puntos > 1) {
      normalizado = sinMoneda.replace(/\./g, "");
    } else if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(sinMoneda)) {
      normalizado = sinMoneda.replace(".", "");
    }
  } else if (tieneComa) {
    const comas = (sinMoneda.match(/,/g) || []).length;
    if (comas > 1) {
      normalizado = sinMoneda.replace(/,/g, "");
    } else if (/^-?[1-9]\d{0,2},\d{3}$/.test(sinMoneda)) {
      normalizado = sinMoneda.replace(",", "");
    } else {
      normalizado = sinMoneda.replace(",", ".");
    }
  }

  const num = Number(normalizado);
  return Number.isFinite(num) ? num : defecto;
}

function detectarDelimitadorCsv(texto: string): "," | ";" {
  let comas = 0;
  let puntosYComa = 0;
  let entreComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (ch === '"') {
      if (entreComillas && texto[i + 1] === '"') {
        i++;
      } else {
        entreComillas = !entreComillas;
      }
      continue;
    }
    if (!entreComillas) {
      if (ch === "\n" || ch === "\r") {
        if (comas > 0 || puntosYComa > 0) break;
      } else if (ch === ";") {
        puntosYComa++;
      } else if (ch === ",") {
        comas++;
      }
    }
  }

  return puntosYComa > comas ? ";" : ",";
}

/**
 * Parser CSV compatible con RFC 4180:
 * - Limpia BOM UTF-8 (\uFEFF)
 * - Autodetecta separador "," o ";"
 * - Respeta comillas y saltos de línea dentro de celdas entrecomilladas
 */
export function parsearCsv(contenido: string): string[][] {
  const texto = (contenido || "").replace(/^\uFEFF/, "");
  if (!texto.trim()) return [];

  const delimitador = detectarDelimitadorCsv(texto);
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let entreComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const caracter = texto[i];

    if (entreComillas) {
      if (caracter === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          entreComillas = false;
        }
      } else {
        campo += caracter;
      }
      continue;
    }

    if (caracter === '"') {
      entreComillas = true;
    } else if (caracter === delimitador) {
      fila.push(campo);
      campo = "";
    } else if (caracter === "\n") {
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else if (caracter === "\r") {
      continue;
    } else {
      campo += caracter;
    }
  }

  if (fila.length > 0 || campo.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }

  return filas.filter((linea) => linea.some((celda) => celda.trim().length > 0));
}

function escaparCeldaCsv(valor: unknown): string {
  const texto = valor === null || valor === undefined ? "" : String(valor);
  if (/[;"\r\n]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

/**
 * Genera CSV compatible con Excel en español: UTF-8 con BOM (\uFEFF), separador ";" y escape RFC 4180.
 */
export function generarCsvProductos(productos: Producto[]): string {
  const filas: string[] = [];
  filas.push(COLUMNAS_ESTANDAR.join(";"));

  for (const prod of productos) {
    const tieneControl = controlaStock(prod);
    const celdas = [
      prod.id,
      prod.sku ?? "",
      prod.nombre,
      prod.categoria,
      prod.subcategoria ?? "",
      prod.marca ?? "",
      prod.precio,
      tieneControl ? prod.stock : "",
      tieneControl ? "true" : "false",
      prod.disponible ? "true" : "false",
      prod.destacado ? "true" : "false",
      prod.descripcionCorta ?? "",
      prod.descripcionLarga ?? "",
      prod.imagenUrl || IMAGEN_PLACEHOLDER,
    ];
    filas.push(celdas.map(escaparCeldaCsv).join(";"));
  }

  return `\uFEFF${filas.join("\r\n")}`;
}

export interface MapaColumnas {
  indices: Partial<Record<ColumnaEstandar, number>>;
}

export function mapearEncabezadosPlanilla(encabezados: string[]): MapaColumnas {
  const indices: Partial<Record<ColumnaEstandar, number>> = {};

  encabezados.forEach((raw, idx) => {
    const clave = normalizarNombreColumna(raw);
    if (!clave) return;

    for (const col of COLUMNAS_ESTANDAR) {
      if (indices[col] !== undefined) continue;
      if (ALIAS_COLUMNAS[col].includes(clave)) {
        indices[col] = idx;
        break;
      }
    }
  });

  if (
    indices.nombre === undefined &&
    indices.sku === undefined &&
    indices.id === undefined
  ) {
    throw new Error(
      "Cabecera inválida: la planilla debe incluir al menos una columna identificadora ('nombre', 'sku' o 'id')."
    );
  }

  return { indices };
}

function leerValorColumna(
  celdas: string[],
  indices: Partial<Record<ColumnaEstandar, number>>,
  col: ColumnaEstandar
): { presente: boolean; valor: string } {
  const idx = indices[col];
  if (idx === undefined) return { presente: false, valor: "" };
  return { presente: true, valor: limpiarCelda(celdas[idx]) };
}

export function parsearBooleano(valor: string): boolean | undefined {
  const v = normalizarTextoBusqueda(valor);
  if (!v) return undefined;
  if (["true", "1", "si", "yes", "activo", "habilitado"].includes(v)) return true;
  if (["false", "0", "no", "inactivo", "deshabilitado"].includes(v)) return false;
  return undefined;
}

export interface HojaPlanillaEntrada {
  nombreHoja: string;
  categoriaPorDefecto?: string;
  filas: string[][];
  numerosFila?: number[];
  mapaImagenesPorFila?: Map<number, string>;
  mapaErroresImagenPorFila?: Map<number, string>;
}

export interface OpcionesMapeoPlanilla {
  categoriaPorDefecto?: string;
  mapaImagenesPorFila?: Map<number, string>;
  mapaErroresImagenPorFila?: Map<number, string>;
  numerosFila?: number[];
  nombreHoja?: string;
}

export interface FilaMapeadaPlanilla {
  numeroFila: number;
  hoja?: string;
  id?: string;
  sku?: string;
  nombre?: string;
  categoria?: string;
  subcategoria?: string;
  marca?: string;
  precio: number;
  precioPresente: boolean;
  precioColumnaPresente: boolean;
  stock: number;
  stockPresente: boolean;
  stockCeldaVacia: boolean;
  stockControlado: boolean;
  stockControladoExplicito?: boolean;
  disponible?: boolean;
  destacado?: boolean;
  descripcionCorta?: string;
  descripcionLarga?: string;
  imagenUrl?: string;
  tieneImagenExplicita: boolean;
}

export interface ResultadoMapeoPlanilla {
  items: FilaMapeadaPlanilla[];
  errores: ErrorFilaImportacion[];
  totalFilasProcesadas: number;
  mapa: MapaColumnas;
}

/**
 * Mapea una matriz de filas (fila 0 = encabezados) a estructuras normalizadas de producto,
 * soportando categoría por defecto de pestaña, imágenes embebidas por fila, links de Drive,
 * fórmulas `=IMAGE(...)`, precios "A consultar" y stock opcional (`stockControlado`).
 */
export function mapearFilasAProductos(
  filas: string[][],
  opciones?: OpcionesMapeoPlanilla
): ResultadoMapeoPlanilla {
  if (filas.length === 0) {
    throw new Error("La planilla no contiene encabezados ni filas de datos.");
  }

  const mapa = mapearEncabezadosPlanilla(filas[0]);
  const { indices } = mapa;
  const items: FilaMapeadaPlanilla[] = [];
  const errores: ErrorFilaImportacion[] = [];
  const categoriaPorDefectoLimpia = opciones?.categoriaPorDefecto
    ? normalizarCategoria(opciones.categoriaPorDefecto)
    : undefined;

  for (let i = 1; i < filas.length; i++) {
    const celdas = filas[i];
    const numeroFila = opciones?.numerosFila?.[i] ?? i + 1;

    const id = leerValorColumna(celdas, indices, "id").valor || undefined;
    const sku = leerValorColumna(celdas, indices, "sku").valor || undefined;
    const nombreCol = leerValorColumna(celdas, indices, "nombre");
    const catCol = leerValorColumna(celdas, indices, "categoria");
    const subcatCol = leerValorColumna(celdas, indices, "subcategoria");
    const marcaCol = leerValorColumna(celdas, indices, "marca");
    const precioCol = leerValorColumna(celdas, indices, "precio");
    const stockCol = leerValorColumna(celdas, indices, "stock");
    const stockCtrlCol = leerValorColumna(celdas, indices, "stockControlado");
    const dispCol = leerValorColumna(celdas, indices, "disponible");
    const destCol = leerValorColumna(celdas, indices, "destacado");
    const descCortaCol = leerValorColumna(celdas, indices, "descripcionCorta");
    const descLargaCol = leerValorColumna(celdas, indices, "descripcionLarga");
    const imgCol = leerValorColumna(celdas, indices, "imagenUrl");

    const referencia = sku || id || nombreCol.valor || undefined;
    const categoriaResuelta = catCol.valor
      ? normalizarCategoria(catCol.valor)
      : categoriaPorDefectoLimpia;

    let precio = 0;
    let precioPresente = false;
    if (precioCol.presente && precioCol.valor !== "") {
      const precioNorm = normalizarTextoBusqueda(precioCol.valor);
      if (precioNorm === "a consultar" || precioNorm === "consultar") {
        precio = 0;
        precioPresente = true;
      } else {
        const p = parsearNumero(precioCol.valor, Number.NaN);
        if (!Number.isFinite(p) || p < 0) {
          errores.push({
            fila: numeroFila,
            hoja: opciones?.nombreHoja,
            motivo: `Precio inválido ('${precioCol.valor}'): debe ser >= 0 o vacío.`,
            referencia,
          });
          continue;
        }
        precio = p;
        precioPresente = true;
      }
    }

    let stockControladoExplicito: boolean | undefined;
    if (stockCtrlCol.valor !== "") {
      stockControladoExplicito = parsearBooleano(stockCtrlCol.valor);
      if (stockControladoExplicito === undefined) {
        errores.push({
          fila: numeroFila,
          hoja: opciones?.nombreHoja,
          motivo: `Valor inválido en 'stockControlado' ('${stockCtrlCol.valor}').`,
          referencia,
        });
        continue;
      }
    }

    let stock = 0;
    let stockCeldaVacia = true;
    let stockControlado = stockControladoExplicito ?? false;

    if (stockCol.presente && stockCol.valor !== "") {
      const stockNorm = normalizarTextoBusqueda(stockCol.valor);
      if (stockNorm === "a pedido" || stockNorm === "sin control") {
        stock = 0;
        stockCeldaVacia = true;
        stockControlado = false;
      } else {
        const s = parsearNumero(stockCol.valor, Number.NaN);
        if (!Number.isFinite(s) || !Number.isInteger(s) || s < 0) {
          errores.push({
            fila: numeroFila,
            hoja: opciones?.nombreHoja,
            motivo: `Stock inválido ('${stockCol.valor}'): debe ser un entero >= 0 o vacío.`,
            referencia,
          });
          continue;
        }
        stock = s;
        stockCeldaVacia = false;
        stockControlado = stockControladoExplicito ?? true;
      }
    }

    let disponible: boolean | undefined;
    if (dispCol.valor !== "") {
      disponible = parsearBooleano(dispCol.valor);
      if (disponible === undefined) {
        errores.push({
          fila: numeroFila,
          hoja: opciones?.nombreHoja,
          motivo: `Valor inválido en 'disponible' ('${dispCol.valor}').`,
          referencia,
        });
        continue;
      }
    }

    let destacado: boolean | undefined;
    if (destCol.valor !== "") {
      destacado = parsearBooleano(destCol.valor);
      if (destacado === undefined) {
        errores.push({
          fila: numeroFila,
          hoja: opciones?.nombreHoja,
          motivo: `Valor inválido en 'destacado' ('${destCol.valor}').`,
          referencia,
        });
        continue;
      }
    }

    let imagenUrl: string | undefined;
    let tieneImagenExplicita = false;
    if (imgCol.valor !== "") {
      const urlLimpia = sanearYTransformarImagenUrl(imgCol.valor);
      if (!urlLimpia) {
        errores.push({
          fila: numeroFila,
          hoja: opciones?.nombreHoja,
          motivo:
            "URL de imagen inválida (se admite ruta local '/', http(s)://, enlace de Google Drive o fórmula =IMAGE).",
          referencia,
        });
        continue;
      }
      imagenUrl = urlLimpia;
      tieneImagenExplicita = true;
    } else {
      const imgEmbebida = opciones?.mapaImagenesPorFila?.get(numeroFila);
      if (imgEmbebida) {
        imagenUrl = imgEmbebida;
        tieneImagenExplicita = true;
      } else {
        const errorImgEmbebida =
          opciones?.mapaErroresImagenPorFila?.get(numeroFila);
        if (errorImgEmbebida) {
          errores.push({
            fila: numeroFila,
            hoja: opciones?.nombreHoja,
            motivo: errorImgEmbebida,
            referencia,
          });
          continue;
        }
      }
    }

    items.push({
      numeroFila,
      hoja: opciones?.nombreHoja,
      id,
      sku,
      nombre: nombreCol.valor || undefined,
      categoria: categoriaResuelta || undefined,
      subcategoria: subcatCol.presente ? subcatCol.valor || undefined : undefined,
      marca: marcaCol.presente ? marcaCol.valor || undefined : undefined,
      precio,
      precioPresente,
      precioColumnaPresente: precioCol.presente,
      stock,
      stockPresente: stockCol.presente,
      stockCeldaVacia,
      stockControlado,
      stockControladoExplicito,
      disponible,
      destacado,
      descripcionCorta: descCortaCol.presente ? descCortaCol.valor : undefined,
      descripcionLarga: descLargaCol.presente ? descLargaCol.valor : undefined,
      imagenUrl,
      tieneImagenExplicita,
    });
  }

  return {
    items,
    errores,
    totalFilasProcesadas: Math.max(0, filas.length - 1),
    mapa,
  };
}
