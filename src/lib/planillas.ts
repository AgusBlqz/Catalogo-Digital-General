// Utilidades puras para parseo numérico, CSV, mapeo de columnas estándar y exportación CSV

import type { ModoImportacion, Producto } from "@/src/types/producto";
import {
  IMAGEN_PLACEHOLDER,
  esImagenUrlValida,
  normalizarCategoria,
  normalizarTextoBusqueda,
} from "@/src/lib/validacion";

export const COLUMNAS_ESTANDAR = [
  "id",
  "sku",
  "nombre",
  "categoria",
  "subcategoria",
  "marca",
  "precio",
  "stock",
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
  disponible: ["disponible", "activo", "habilitado", "publicado"],
  destacado: ["destacado", "bestseller", "vitrina"],
  descripcionCorta: ["descripcioncorta", "descripcion", "detalle", "resumen"],
  descripcionLarga: ["descripcionlarga", "detallada", "notas", "detallecompleto"],
  imagenUrl: ["imagenurl", "imagen", "foto", "url", "urlimagen"],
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
      // Formato local: 15.000,50 -> 15000.50
      normalizado = sinMoneda.replace(/\./g, "").replace(",", ".");
    } else {
      // Formato US: 15,000.50 -> 15000.50
      normalizado = sinMoneda.replace(/,/g, "");
    }
  } else if (tienePunto) {
    const puntos = (sinMoneda.match(/\./g) || []).length;
    if (puntos > 1) {
      // Múltiples puntos: 1.250.000 -> 1250000
      normalizado = sinMoneda.replace(/\./g, "");
    } else if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(sinMoneda)) {
      // Punto de miles único: 15.000 -> 15000
      normalizado = sinMoneda.replace(".", "");
    }
  } else if (tieneComa) {
    const comas = (sinMoneda.match(/,/g) || []).length;
    if (comas > 1) {
      // Múltiples comas: 1,250,000 -> 1250000
      normalizado = sinMoneda.replace(/,/g, "");
    } else if (/^-?[1-9]\d{0,2},\d{3}$/.test(sinMoneda)) {
      // Coma de miles única: 15,000 -> 15000
      normalizado = sinMoneda.replace(",", "");
    } else {
      // Coma decimal: 15000,50 -> 15000.50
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
    const celdas = [
      prod.id,
      prod.sku ?? "",
      prod.nombre,
      prod.categoria,
      prod.subcategoria ?? "",
      prod.marca ?? "",
      prod.precio,
      prod.stock,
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

function parsearBooleano(valor: string): boolean | undefined {
  const v = normalizarTextoBusqueda(valor);
  if (!v) return undefined;
  if (["true", "1", "si", "yes", "activo", "habilitado"].includes(v)) return true;
  if (["false", "0", "no", "inactivo", "deshabilitado"].includes(v)) return false;
  return undefined;
}

export interface FilaImportadaValidada {
  numeroFila: number;
  id?: string;
  sku?: string;
  nombre?: string;
  categoria?: string;
  subcategoria?: string;
  marca?: string;
  precio?: number;
  stock?: number;
  disponible?: boolean;
  destacado?: boolean;
  descripcionCorta?: string;
  descripcionLarga?: string;
  imagenUrl?: string;
  tieneImagenExplicita: boolean;
}

export function parsearFilaImportacion(
  celdas: string[],
  numeroFila: number,
  mapa: MapaColumnas,
  esExistente: boolean,
  modo: ModoImportacion
): { ok: true; datos: FilaImportadaValidada } | { ok: false; motivo: string; referencia?: string } {
  const { indices } = mapa;

  const id = leerValorColumna(celdas, indices, "id").valor || undefined;
  const sku = leerValorColumna(celdas, indices, "sku").valor || undefined;
  const nombreCol = leerValorColumna(celdas, indices, "nombre");
  const catCol = leerValorColumna(celdas, indices, "categoria");
  const subcatCol = leerValorColumna(celdas, indices, "subcategoria");
  const marcaCol = leerValorColumna(celdas, indices, "marca");
  const precioCol = leerValorColumna(celdas, indices, "precio");
  const stockCol = leerValorColumna(celdas, indices, "stock");
  const dispCol = leerValorColumna(celdas, indices, "disponible");
  const destCol = leerValorColumna(celdas, indices, "destacado");
  const descCortaCol = leerValorColumna(celdas, indices, "descripcionCorta");
  const descLargaCol = leerValorColumna(celdas, indices, "descripcionLarga");
  const imgCol = leerValorColumna(celdas, indices, "imagenUrl");

  const referencia = sku || id || nombreCol.valor || undefined;

  if (!esExistente) {
    if (!nombreCol.valor) {
      return { ok: false, motivo: "Falta el campo obligatorio 'nombre' para crear producto nuevo.", referencia };
    }
    if (!catCol.valor) {
      return { ok: false, motivo: "Falta el campo obligatorio 'categoria' para crear producto nuevo.", referencia };
    }
  }

  let precio: number | undefined;
  if (precioCol.valor !== "") {
    const p = parsearNumero(precioCol.valor, Number.NaN);
    if (!Number.isFinite(p) || p < 0) {
      return { ok: false, motivo: `Precio inválido ('${precioCol.valor}'): debe ser >= 0.`, referencia };
    }
    precio = p;
  } else if (!esExistente) {
    return { ok: false, motivo: "Falta el campo obligatorio 'precio' para crear producto nuevo.", referencia };
  }

  let stock: number | undefined;
  if (stockCol.valor !== "") {
    const s = parsearNumero(stockCol.valor, Number.NaN);
    if (!Number.isFinite(s) || !Number.isInteger(s) || s < 0) {
      return {
        ok: false,
        motivo: `Stock inválido ('${stockCol.valor}'): debe ser un número entero >= 0.`,
        referencia,
      };
    }
    stock = s;
  } else if (!esExistente) {
    return { ok: false, motivo: "Falta el campo obligatorio 'stock' para crear producto nuevo.", referencia };
  } else if (modo === "restock") {
    stock = 0;
  }

  let disponible: boolean | undefined;
  if (dispCol.valor !== "") {
    disponible = parsearBooleano(dispCol.valor);
    if (disponible === undefined) {
      return { ok: false, motivo: `Valor inválido en 'disponible' ('${dispCol.valor}').`, referencia };
    }
  }

  let destacado: boolean | undefined;
  if (destCol.valor !== "") {
    destacado = parsearBooleano(destCol.valor);
    if (destacado === undefined) {
      return { ok: false, motivo: `Valor inválido en 'destacado' ('${destCol.valor}').`, referencia };
    }
  }

  let imagenUrl: string | undefined;
  let tieneImagenExplicita = false;
  if (imgCol.valor !== "") {
    if (!esImagenUrlValida(imgCol.valor)) {
      return {
        ok: false,
        motivo: "URL de imagen inválida (solo se permite ruta relativa '/' o http(s)://).",
        referencia,
      };
    }
    imagenUrl = imgCol.valor;
    tieneImagenExplicita = true;
  }

  return {
    ok: true,
    datos: {
      numeroFila,
      id,
      sku,
      nombre: nombreCol.valor || undefined,
      categoria: catCol.valor ? normalizarCategoria(catCol.valor) : undefined,
      subcategoria: subcatCol.presente ? subcatCol.valor || undefined : undefined,
      marca: marcaCol.presente ? marcaCol.valor || undefined : undefined,
      precio,
      stock,
      disponible,
      destacado,
      descripcionCorta: descCortaCol.presente ? descCortaCol.valor : undefined,
      descripcionLarga: descLargaCol.presente ? descLargaCol.valor : undefined,
      imagenUrl,
      tieneImagenExplicita,
    },
  };
}

export function extraerIdentificadoresFila(
  celdas: string[],
  mapa: MapaColumnas
): { id?: string; sku?: string } {
  const id = leerValorColumna(celdas, mapa.indices, "id").valor || undefined;
  const sku = leerValorColumna(celdas, mapa.indices, "sku").valor || undefined;
  return { id, sku };
}
