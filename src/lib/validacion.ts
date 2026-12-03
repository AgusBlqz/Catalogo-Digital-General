// Utilidades puras de validación, saneamiento y normalización de texto e imágenes

import type { Producto } from "@/src/types/producto";

export const IMAGEN_PLACEHOLDER = "/placeholder-producto.svg";

/**
 * Verifica que la URL de imagen sea segura y válida:
 * - Ruta local relativa que comience con "/" (no "//" ni "/\")
 * - URL absoluta con protocolo http: o https:
 * Rechaza javascript:, data:, vbscript:, cadenas vacías o con espacios/caracteres de control.
 */
export function esImagenUrlValida(url: unknown): boolean {
  if (typeof url !== "string") return false;
  const limpia = url.trim();
  if (!limpia) return false;
  if (/[\s\u0000-\u001F\u007F]/.test(limpia)) return false;

  if (limpia.startsWith("/")) {
    if (limpia.startsWith("//") || limpia.startsWith("/\\")) {
      return false;
    }
    return limpia.length > 1;
  }

  try {
    const parsed = new URL(limpia);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    return parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/**
 * Devuelve una URL segura para renderizar; si está vacía o es inválida, usa el placeholder local.
 */
export function normalizarImagenUrl(url: unknown): string {
  if (typeof url !== "string") return IMAGEN_PLACEHOLDER;
  const limpia = url.trim();
  if (!limpia) return IMAGEN_PLACEHOLDER;
  return esImagenUrlValida(limpia) ? limpia : IMAGEN_PLACEHOLDER;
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
