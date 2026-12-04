// Utilidades puras de validación, saneamiento y normalización de texto e imágenes

import type { Producto } from "@/src/types/producto";

export const IMAGEN_PLACEHOLDER = "/placeholder-producto.svg";

const REGEX_FORMULA_IMAGE =
  /^=\s*IMAGE\s*\(\s*(['"])([^'"]+)\1(?:\s*[,;].*)?\)\s*$/i;
const REGEX_RUTA_LOCAL_SEGURA = /^\/[a-zA-Z0-9/_.-]+$/;
const REGEX_RUTA_API_IMAGEN =
  /^\/api\/imagenes\/img-[a-f0-9]+\.(png|jpe?g|webp|svg)$/i;
const REGEX_DRIVE_ID = /^[a-zA-Z0-9_-]{8,}$/;

/**
 * Si la celda viene con una fórmula de planilla `=IMAGE("url")` o `=IMAGE('url')`,
 * devuelve la URL interna; en caso contrario devuelve el texto original recortado.
 */
export function extraerUrlDeFormulaImage(valor: string): string {
  const limpio = valor.trim();
  const match = REGEX_FORMULA_IMAGE.exec(limpio);
  if (match && match[2]) {
    return match[2].trim();
  }
  return limpio;
}

/**
 * Convierte enlaces compartidos de Google Drive a enlace directo visualizable.
 */
function convertirUrlGoogleDrive(parsed: URL): string {
  const host = parsed.hostname.toLowerCase();
  if (host !== "drive.google.com" && host !== "www.drive.google.com") {
    return parsed.toString();
  }

  let fileId = "";
  const matchFile = /\/(?:file\/)?d\/([a-zA-Z0-9_-]+)/.exec(parsed.pathname);
  if (matchFile && matchFile[1]) {
    fileId = matchFile[1];
  } else {
    const idParam = parsed.searchParams.get("id")?.trim() ?? "";
    if (idParam) {
      fileId = idParam;
    }
  }

  if (fileId && REGEX_DRIVE_ID.test(fileId)) {
    return `https://drive.google.com/uc?export=view&id=${fileId}`;
  }

  return parsed.toString();
}

/**
 * Valida, extrae fórmula `=IMAGE(...)` y normaliza enlaces de Google Drive o rutas locales.
 * Devuelve `null` si el valor es vacío, peligroso o no tiene formato válido.
 */
export function sanearYTransformarImagenUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const sinFormula = extraerUrlDeFormulaImage(url);
  if (!sinFormula) return null;
  if (/[\s\u0000-\u001F\u007F]/.test(sinFormula)) return null;

  if (sinFormula.startsWith("/")) {
    if (
      sinFormula.startsWith("//") ||
      sinFormula.startsWith("/\\") ||
      sinFormula.includes("..")
    ) {
      return null;
    }
    if (sinFormula.startsWith("/api/imagenes/")) {
      return REGEX_RUTA_API_IMAGEN.test(sinFormula) ? sinFormula : null;
    }
    return REGEX_RUTA_LOCAL_SEGURA.test(sinFormula) ? sinFormula : null;
  }

  try {
    const parsed = new URL(sinFormula);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname) return null;
    return convertirUrlGoogleDrive(parsed);
  } catch {
    return null;
  }
}

/**
 * Verifica que la URL de imagen (o fórmula `=IMAGE(...)` / link de Drive) sea segura y válida:
 * - Ruta local segura (`/api/imagenes/...`, `/placeholder-producto.svg`, etc.)
 * - URL absoluta con protocolo http: o https:
 * Rechaza javascript:, data:, vbscript:, file:, cadenas vacías o textos rotos.
 */
export function esImagenUrlValida(url: unknown): boolean {
  return sanearYTransformarImagenUrl(url) !== null;
}

/**
 * Devuelve una URL segura y transformada para renderizar/guardar;
 * si está vacía o es inválida, usa el placeholder local.
 */
export function normalizarImagenUrl(url: unknown): string {
  return sanearYTransformarImagenUrl(url) ?? IMAGEN_PLACEHOLDER;
}

/**
 * Normaliza texto para búsqueda insensible a mayúsculas y tildes/diacríticos.
 */
export function normalizarTextoBusqueda(txt: string): string {
  return (txt || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Normaliza nombres de categorías colapsando espacios repetidos.
 */
export function normalizarCategoria(categoria: string): string {
  return (categoria || "").trim().replace(/\s+/g, " ");
}

/**
 * Extrae categorías únicas normalizadas (sin duplicados por mayúsculas/minúsculas o tildes).
 * Conserva la capitalización de la primera aparición.
 */
export function extraerCategorias(productos: Producto[]): string[] {
  const mapa = new Map<string, string>();
  for (const p of productos) {
    const limpia = normalizarCategoria(p.categoria || "");
    if (!limpia) continue;
    const clave = normalizarTextoBusqueda(limpia);
    if (!mapa.has(clave)) {
      mapa.set(clave, limpia);
    }
  }
  return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "es"));
}
