// Lectura y generación de planillas Excel (.xlsx) en servidor usando ExcelJS

import ExcelJS from "exceljs";
import { COLUMNAS_ESTANDAR } from "@/src/lib/planillas";
import { IMAGEN_PLACEHOLDER } from "@/src/lib/validacion";
import type { Producto } from "@/src/types/producto";

function extraerTextoCelda(valor: ExcelJS.CellValue): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "string" || typeof valor === "number" || typeof valor === "boolean") {
    return String(valor).trim();
  }
  if (valor instanceof Date) {
    return valor.toISOString();
  }
  if (typeof valor === "object") {
    if ("richText" in valor && Array.isArray(valor.richText)) {
      return valor.richText
        .map((parte) => parte.text ?? "")
        .join("")
        .trim();
    }
    if ("hyperlink" in valor && typeof valor.hyperlink === "string") {
      return (valor.text || valor.hyperlink).trim();
    }
    if ("result" in valor) {
      return extraerTextoCelda(valor.result as ExcelJS.CellValue);
    }
    if ("text" in valor && typeof (valor as { text?: unknown }).text === "string") {
      return String((valor as { text: string }).text).trim();
    }
  }
  return "";
}

/**
 * Lee las filas de la primera hoja de un archivo .xlsx como matriz de textos.
 * Preserva el índice de cada columna aunque existan celdas vacías intermedias.
 */
export async function leerFilasXlsx(buffer: Buffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);

  const hoja = workbook.worksheets[0];
  if (!hoja) return [];

  const maxColumnas = Math.max(hoja.columnCount, hoja.actualColumnCount, COLUMNAS_ESTANDAR.length);
  const filas: string[][] = [];

  hoja.eachRow({ includeEmpty: false }, (row) => {
    const celdas: string[] = [];
    for (let col = 1; col <= maxColumnas; col++) {
      celdas.push(extraerTextoCelda(row.getCell(col).value));
    }
    if (celdas.some((c) => c.length > 0)) {
      filas.push(celdas);
    }
  });

  return filas;
}

/**
 * Genera un archivo .xlsx con todos los productos y las 13 columnas estándar.
 */
export async function generarXlsxProductos(productos: Producto[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Catálogo Digital General";
  workbook.created = new Date();

  const hoja = workbook.addWorksheet("Inventario");

  hoja.columns = COLUMNAS_ESTANDAR.map((col) => ({
    header: col,
    key: col,
    width:
      col === "nombre" || col === "descripcionCorta" || col === "descripcionLarga" || col === "imagenUrl"
        ? 34
        : col === "id" || col === "sku" || col === "categoria" || col === "subcategoria" || col === "marca"
        ? 20
        : 14,
  }));

  const filaCabecera = hoja.getRow(1);
  filaCabecera.font = { bold: true };

  for (const prod of productos) {
    hoja.addRow({
      id: prod.id,
      sku: prod.sku ?? "",
      nombre: prod.nombre,
      categoria: prod.categoria,
      subcategoria: prod.subcategoria ?? "",
      marca: prod.marca ?? "",
      precio: prod.precio,
      stock: prod.stock,
      disponible: prod.disponible ? "true" : "false",
      destacado: prod.destacado ? "true" : "false",
      descripcionCorta: prod.descripcionCorta ?? "",
      descripcionLarga: prod.descripcionLarga ?? "",
      imagenUrl: prod.imagenUrl || IMAGEN_PLACEHOLDER,
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
