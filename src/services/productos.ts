// Servicio del catálogo de productos y sincronización con Google Sheets

import { productosIniciales } from "@/src/data/productos-ejemplo";
import { siteConfig } from "@/src/config/site";
import type { Producto } from "@/src/types/producto";

const IMAGEN_DEFAULT = "/placeholder-producto.svg";

// Normaliza encabezados: minúsculas, sin acentos, sin espacios/guiones ("Descripción Corta" -> "descripcioncorta")
function normalizarClave(valor: string = ""): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s_\-.]/g, "")
    .trim();
}

// Convierte enlaces comunes de Google Sheets a su URL de exportación CSV
export function normalizarUrlGoogleSheets(url: string): string {
  const limpia = url.trim();
  if (!limpia) return "";

  // Enlaces "Publicar en la web": aseguramos output=csv
  if (/\/spreadsheets\/d\/e\//.test(limpia)) {
    if (/output=csv/.test(limpia)) return limpia;
    const base = limpia.replace(/\/pubhtml.*$/, "/pub").replace(/\?.*$/, "");
    const gid = limpia.match(/[?&#]gid=(\d+)/)?.[1];
    return `${base}?output=csv${gid ? `&gid=${gid}` : ""}`;
  }

  // Enlaces de edición/vista: /spreadsheets/d/{ID}/edit#gid=0
  const id = limpia.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)?.[1];
  if (id && !/\/export\?/.test(limpia) && !/\/gviz\//.test(limpia)) {
    const gid = limpia.match(/[?&#]gid=(\d+)/)?.[1];
    return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
  }

  return limpia;
}

function esVerdadero(valor: string): boolean {
  return ["true", "si", "1", "x", "yes", "verdadero"].includes(normalizarClave(valor));
}

function limpiarCelda(valor: string = ""): string {
  return valor.trim().replace(/^"+|"+$/g, "").trim();
}

function parsearNumero(valor: string = "", defecto: number = 0): number {
  const limpio = limpiarCelda(valor).replace(/[^0-9.,-]/g, "");
  if (!limpio) return defecto;

  let normalizado = limpio;
  if (limpio.includes(".") && limpio.includes(",")) {
    normalizado = limpio.replace(/\./g, "").replace(",", ".");
  } else if (limpio.includes(",")) {
    normalizado = limpio.replace(",", ".");
  }
  const num = Number(normalizado);
  return Number.isFinite(num) ? num : defecto;
}

// Parser CSV compatible con RFC 4180
function parsearCsv(contenido: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let entreComillas = false;

  for (let i = 0; i < contenido.length; i++) {
    const caracter = contenido[i];

    if (entreComillas) {
      if (caracter === '"') {
        if (contenido[i + 1] === '"') {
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
    } else if (caracter === ",") {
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

function leerColumna(fila: Record<string, string>, ...nombres: string[]): string {
  for (const nombre of nombres) {
    const val = fila[normalizarClave(nombre)];
    if (val !== undefined && limpiarCelda(val).length > 0) {
      return limpiarCelda(val);
    }
  }
  return "";
}

function mapearCsvAProductos(contenido: string): Producto[] {
  const filas = parsearCsv(contenido.replace(/^\uFEFF/, ""));
  if (filas.length < 2) return [];

  const encabezados = filas[0].map((h) => normalizarClave(limpiarCelda(h)));
  const productos: Producto[] = [];

  for (const celdas of filas.slice(1)) {
    const fila: Record<string, string> = {};
    encabezados.forEach((encabezado, indice) => {
      fila[encabezado] = celdas[indice] ?? "";
    });

    const id = leerColumna(fila, "id", "codigo", "sku") || `prod-${productos.length + 1}`;
    const nombre = leerColumna(fila, "nombre", "producto", "titulo", "articulo");

    if (!nombre) continue;

    const precio = parsearNumero(leerColumna(fila, "precio", "precio_referencia", "precioreferencia", "valor"), 0);
    // Si la celda de stock está vacía (o la columna no existe) no se controla stock: se consulta por WhatsApp
    const stockTexto = leerColumna(fila, "stock", "cantidad", "disponibles");
    const stockControlado = stockTexto !== "";
    const stock = stockControlado ? Math.max(0, Math.floor(parsearNumero(stockTexto, 0))) : 0;
    const categoria = leerColumna(fila, "categoria", "rubro", "tipo") || "General";
    const subcategoria = leerColumna(fila, "subcategoria", "subrubro");
    const marca = leerColumna(fila, "marca", "fabricante");
    const descripcionCorta = leerColumna(fila, "descripcioncorta", "descripcion", "detalle");
    const descripcionLarga = leerColumna(fila, "descripcionlarga", "detallada", "notas");
    const imagenUrl = leerColumna(fila, "imagenurl", "imagen", "foto", "url") || IMAGEN_DEFAULT;
    const disponibleTexto = leerColumna(fila, "disponible", "activo", "habilitado", "visible");
    const disponible = disponibleTexto === "" ? true : esVerdadero(disponibleTexto);
    const destacado = esVerdadero(leerColumna(fila, "destacado", "bestseller"));

    productos.push({
      id,
      nombre,
      categoria,
      subcategoria: subcategoria || undefined,
      marca: marca || undefined,
      precio,
      stock,
      stockControlado,
      disponible,
      destacado,
      descripcionCorta,
      descripcionLarga: descripcionLarga || descripcionCorta,
      imagenUrl,
      sku: leerColumna(fila, "sku", "codigo") || id,
    });
  }

  return productos;
}

// Obtiene la lista completa de productos
export async function obtenerProductos(): Promise<Producto[]> {
  const urlCsv = normalizarUrlGoogleSheets(siteConfig.urlCsvGoogleSheet);

  if (!urlCsv) {
    return productosIniciales;
  }

  try {
    const respuesta = await fetch(urlCsv, {
      next: { revalidate: 30 }, // Revalida cada 30 segundos
    });

    if (!respuesta.ok) {
      console.warn(`No se pudo obtener el CSV remoto (HTTP ${respuesta.status}). Usando datos locales.`);
      return productosIniciales;
    }

    const contenido = await respuesta.text();
    const productosRemotos = mapearCsvAProductos(contenido);

    if (productosRemotos.length === 0) {
      console.warn("El CSV remoto no devolvió productos válidos. Usando datos locales.");
      return productosIniciales;
    }

    return productosRemotos;
  } catch (error) {
    console.error("Error al obtener catálogo remoto desde Google Sheets:", error);
    return productosIniciales;
  }
}

// Obtiene todas las categorías únicas disponibles en el catálogo
export function extraerCategorias(productos: Producto[]): string[] {
  const conjunto = new Set<string>();
  productos.forEach((p) => {
    if (p.categoria && p.categoria.trim()) {
      conjunto.add(p.categoria.trim());
    }
  });
  return Array.from(conjunto).sort();
}
