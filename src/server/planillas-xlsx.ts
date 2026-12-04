// Lectura multi-hoja, extracción de imágenes embebidas y generación de Excel (.xlsx) con ExcelJS

import ExcelJS from "exceljs";
import {
  COLUMNAS_ESTANDAR,
  type HojaPlanillaEntrada,
} from "@/src/lib/planillas";
import { formatearFechaHora, formatearMoneda } from "@/src/lib/formato";
import { controlaStock } from "@/src/lib/stock";
import {
  IMAGEN_PLACEHOLDER,
  normalizarCategoria,
  normalizarTextoBusqueda,
} from "@/src/lib/validacion";
import { guardarImagenBuffer } from "@/src/server/imagenes";
import type { Pedido, Producto } from "@/src/types/producto";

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

export interface HojaXlsxLeida extends HojaPlanillaEntrada {
  numerosFila: number[];
  mapaImagenesPorFila: Map<number, string>;
  mapaErroresImagenPorFila: Map<number, string>;
}

function esHojaReservada(nombre: string): boolean {
  return HOJAS_RESERVADAS.has(normalizarTextoBusqueda(nombre));
}

function esNombreHojaGenerico(nombre: string): boolean {
  const norm = normalizarTextoBusqueda(nombre).replace(/[\s_-]+/g, "");
  return NOMBRES_HOJA_GENERICOS.has(norm);
}

function extraerTextoCelda(valor: ExcelJS.CellValue): string {
  if (valor === null || valor === undefined) return "";
  if (
    typeof valor === "string" ||
    typeof valor === "number" ||
    typeof valor === "boolean"
  ) {
    return String(valor).trim();
  }
  if (valor instanceof Date) {
    return valor.toISOString();
  }
  if (typeof valor === "object") {
    if ("formula" in valor && typeof valor.formula === "string") {
      const formula = valor.formula.trim();
      if (/^=?\s*IMAGE\s*\(/i.test(formula)) {
        return formula.startsWith("=") ? formula : `=${formula}`;
      }
      if ("result" in valor && valor.result !== undefined) {
        return extraerTextoCelda(valor.result as ExcelJS.CellValue);
      }
    }
    if ("richText" in valor && Array.isArray(valor.richText)) {
      return valor.richText
        .map((parte) => parte.text ?? "")
        .join("")
        .trim();
    }
    if ("hyperlink" in valor && typeof valor.hyperlink === "string") {
      return (valor.text || valor.hyperlink).trim();
    }
    if ("result" in valor && valor.result !== undefined) {
      return extraerTextoCelda(valor.result as ExcelJS.CellValue);
    }
    if (
      "text" in valor &&
      typeof (valor as { text?: unknown }).text === "string"
    ) {
      return String((valor as { text: string }).text).trim();
    }
  }
  return "";
}

function sanitizarNombrePestana(
  nombreDeseado: string,
  nombresUsados: Set<string>,
  permitirReservado: boolean = false
): string {
  let base = (nombreDeseado || "General")
    .replace(/[:\\/?*\[\]]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  if (!base) base = "General";
  if (!permitirReservado && esHojaReservada(base)) {
    base = `Cat ${base}`;
  }

  base = base.slice(0, 31).trim() || "General";

  let candidato = base;
  let contador = 2;
  while (nombresUsados.has(candidato.toLowerCase())) {
    const sufijo = ` (${contador})`;
    candidato = `${base.slice(0, 31 - sufijo.length).trim()}${sufijo}`;
    contador++;
  }

  nombresUsados.add(candidato.toLowerCase());
  return candidato;
}

function estilizarCabecera(hoja: ExcelJS.Worksheet): void {
  const filaCabecera = hoja.getRow(1);
  filaCabecera.height = 24;
  filaCabecera.eachCell((celda) => {
    celda.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF16424B" },
    };
    celda.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
      size: 11,
    };
    celda.alignment = { vertical: "middle", horizontal: "left" };
  });
  hoja.views = [{ state: "frozen", ySplit: 1 }];
}

function configurarColumnasProductos(
  hoja: ExcelJS.Worksheet,
  columnas: readonly string[]
): void {
  hoja.columns = columnas.map((col) => ({
    header: col,
    key: col,
    width:
      col === "nombre" ||
      col === "descripcionCorta" ||
      col === "descripcionLarga" ||
      col === "imagenUrl"
        ? 34
        : col === "id" ||
          col === "sku" ||
          col === "categoria" ||
          col === "subcategoria" ||
          col === "marca"
        ? 20
        : 16,
  }));
  estilizarCabecera(hoja);
}

/**
 * Lee todas las pestañas no reservadas de un `.xlsx`, detecta categoría por pestaña
 * cuando aplica y extrae imágenes embebidas guardándolas en `data/uploads/`.
 */
export async function leerFilasXlsx(buffer: Buffer): Promise<HojaXlsxLeida[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]
  );

  const hojasValidas = workbook.worksheets.filter(
    (ws) => !esHojaReservada(ws.name)
  );
  if (hojasValidas.length === 0) return [];

  const resultado: HojaXlsxLeida[] = [];

  for (const hoja of hojasValidas) {
    const esUnicaGenerica =
      hojasValidas.length === 1 && esNombreHojaGenerico(hoja.name);
    const categoriaPorDefecto = esUnicaGenerica
      ? undefined
      : normalizarCategoria(hoja.name) || undefined;

    const mapaImagenesPorFila = new Map<number, string>();
    const mapaErroresImagenPorFila = new Map<number, string>();

    const imagenesHoja = hoja.getImages();
    for (const img of imagenesHoja) {
      const tl = img.range?.tl as
        | { nativeRow?: number; row?: number }
        | undefined;
      const rawRow =
        typeof tl?.nativeRow === "number"
          ? tl.nativeRow
          : typeof tl?.row === "number"
          ? tl.row
          : undefined;
      if (rawRow === undefined || !Number.isFinite(rawRow)) continue;

      const filaExcel = Math.floor(rawRow) + 1;
      if (mapaImagenesPorFila.has(filaExcel)) continue;

      const media = workbook.getImage(Number(img.imageId));
      if (!media || !media.buffer) continue;

      try {
        const buf = Buffer.from(media.buffer as unknown as Uint8Array);
        const ext = media.extension || "png";
        const urlLocal = await guardarImagenBuffer(buf, ext);
        mapaImagenesPorFila.set(filaExcel, urlLocal);
      } catch (err) {
        const motivo =
          err instanceof Error
            ? err.message
            : "No se pudo procesar la imagen embebida en la fila.";
        if (!mapaErroresImagenPorFila.has(filaExcel)) {
          mapaErroresImagenPorFila.set(filaExcel, motivo);
        }
      }
    }

    const maxColumnas = Math.max(
      hoja.columnCount,
      hoja.actualColumnCount,
      COLUMNAS_ESTANDAR.length
    );
    const filas: string[][] = [];
    const numerosFila: number[] = [];

    hoja.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const celdas: string[] = [];
      for (let col = 1; col <= maxColumnas; col++) {
        celdas.push(extraerTextoCelda(row.getCell(col).value));
      }
      if (celdas.some((c) => c.length > 0)) {
        filas.push(celdas);
        numerosFila.push(rowNumber);
      }
    });

    if (filas.length > 0) {
      resultado.push({
        nombreHoja: hoja.name,
        categoriaPorDefecto,
        filas,
        numerosFila,
        mapaImagenesPorFila,
        mapaErroresImagenPorFila,
      });
    }
  }

  return resultado;
}

/**
 * Genera un archivo `.xlsx` multi-hoja (una pestaña por categoría) más una pestaña `Pedidos`.
 */
export async function generarXlsxProductos(
  productos: Producto[],
  pedidos?: Pedido[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Catálogo Digital General";
  workbook.created = new Date();

  const grupos = new Map<string, { nombre: string; items: Producto[] }>();
  for (const prod of productos) {
    const catLimpia = normalizarCategoria(prod.categoria || "General") || "General";
    const clave = normalizarTextoBusqueda(catLimpia);
    const grupo = grupos.get(clave);
    if (grupo) {
      grupo.items.push(prod);
    } else {
      grupos.set(clave, { nombre: catLimpia, items: [prod] });
    }
  }

  if (grupos.size === 0) {
    grupos.set("general", { nombre: "General", items: [] });
  }

  const nombresUsados = new Set<string>();

  for (const grupo of grupos.values()) {
    const nombreHoja = sanitizarNombrePestana(grupo.nombre, nombresUsados);
    const hoja = workbook.addWorksheet(nombreHoja);
    configurarColumnasProductos(hoja, COLUMNAS_ESTANDAR);

    for (const prod of grupo.items) {
      const tieneControl = controlaStock(prod);
      hoja.addRow({
        id: prod.id,
        sku: prod.sku ?? "",
        nombre: prod.nombre,
        categoria: prod.categoria,
        subcategoria: prod.subcategoria ?? "",
        marca: prod.marca ?? "",
        precio: prod.precio,
        stock: tieneControl ? prod.stock : "",
        stockControlado: tieneControl ? "true" : "false",
        disponible: prod.disponible ? "true" : "false",
        destacado: prod.destacado ? "true" : "false",
        descripcionCorta: prod.descripcionCorta ?? "",
        descripcionLarga: prod.descripcionLarga ?? "",
        imagenUrl: prod.imagenUrl || IMAGEN_PLACEHOLDER,
      });
    }
  }

  if (pedidos !== undefined) {
    const nombrePedidos = sanitizarNombrePestana("Pedidos", nombresUsados, true);
    const hojaPedidos = workbook.addWorksheet(nombrePedidos);
    hojaPedidos.columns = [
      { header: "Código", key: "id", width: 14 },
      { header: "Fecha", key: "fecha", width: 20 },
      { header: "Estado", key: "estado", width: 14 },
      { header: "Cliente", key: "cliente", width: 24 },
      { header: "Entrega / Dirección", key: "direccion", width: 28 },
      { header: "Notas", key: "notas", width: 28 },
      { header: "Total", key: "total", width: 16 },
      { header: "Ítems", key: "items", width: 48 },
    ];
    estilizarCabecera(hojaPedidos);

    for (const ped of pedidos) {
      const resumenItems = ped.items
        .map((it) => {
          const precioTxt =
            it.precioUnitario > 0
              ? `${formatearMoneda(it.precioUnitario)} c/u`
              : "A consultar";
          return `${it.cantidad}x ${it.nombre} (${precioTxt})`;
        })
        .join("; ");

      hojaPedidos.addRow({
        id: ped.id,
        fecha: formatearFechaHora(ped.fechaCreacion),
        estado: ped.estado,
        cliente: ped.cliente.nombre,
        direccion: ped.cliente.direccion ?? "",
        notas: ped.cliente.observaciones ?? "",
        total: ped.total > 0 ? formatearMoneda(ped.total) : "A consultar",
        items: resumenItems,
      });
    }
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Genera una plantilla `.xlsx` multi-hoja lista para completar por el usuario
 * (sin IDs obligatorios, con ejemplos de precio "A consultar" y stock "A pedido").
 */
export async function generarPlantillaXlsx(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Catálogo Digital General";
  workbook.created = new Date();

  const columnasPlantilla = [
    "sku",
    "nombre",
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

  const hojasEjemplo: Array<{
    nombre: string;
    filas: Array<Record<(typeof columnasPlantilla)[number], string | number>>;
  }> = [
    {
      nombre: "Electrodomésticos",
      filas: [
        {
          sku: "ELEC-PAV-001",
          nombre: "Pava Eléctrica Acero Inoxidable 1.7L",
          subcategoria: "Pequeños electro",
          marca: "Nordic Home",
          precio: 45900,
          stock: 8,
          stockControlado: "true",
          disponible: "true",
          destacado: "true",
          descripcionCorta: "Corte automático, base giratoria 360° y filtro removible.",
          descripcionLarga: "Pava eléctrica de acero cepillado con indicador de nivel de agua y resistencia oculta de 2000W.",
          imagenUrl: "",
        },
        {
          sku: "ELEC-CAF-002",
          nombre: "Cafetera Express Profesional (A pedido)",
          subcategoria: "Café",
          marca: "Barista Pro",
          precio: "",
          stock: "",
          stockControlado: "false",
          disponible: "true",
          destacado: "false",
          descripcionCorta: "Precio a consultar y disponibilidad a pedido.",
          descripcionLarga: "Bomba italiana de 15 bares, vaporizador de leche y porta-filtro doble.",
          imagenUrl: "",
        },
      ],
    },
    {
      nombre: "Perfumes",
      filas: [
        {
          sku: "PERF-FLO-001",
          nombre: "Eau de Parfum Notas Cítricas 100ml",
          subcategoria: "Fragancias",
          marca: "Atelier Botánica",
          precio: 62000,
          stock: 10,
          stockControlado: "true",
          disponible: "true",
          destacado: "true",
          descripcionCorta: "Bergamota, flor de naranjo y cedro blanco.",
          descripcionLarga: "Fragancia fresca de larga duración presentada en frasco de vidrio reciclable.",
          imagenUrl: "",
        },
        {
          sku: "PERF-SET-002",
          nombre: "Set Regalo Edición Especial",
          subcategoria: "Sets",
          marca: "Atelier Botánica",
          precio: 0,
          stock: "",
          stockControlado: "false",
          disponible: "true",
          destacado: "false",
          descripcionCorta: "Consultar cotización y armado personalizado.",
          descripcionLarga: "Incluye fragancia principal, crema corporal y bolsa de presentación.",
          imagenUrl: "",
        },
      ],
    },
    {
      nombre: "Hogar",
      filas: [
        {
          sku: "HOG-LAM-001",
          nombre: "Lámpara de Mesa Cerámica Piedra",
          subcategoria: "Iluminación",
          marca: "Lumina",
          precio: 34500,
          stock: 5,
          stockControlado: "true",
          disponible: "true",
          destacado: "false",
          descripcionCorta: "Pantalla de lino natural y base cerámica artesanal.",
          descripcionLarga: "Iluminación cálida ideal para mesa de luz o escritorio. Incluye cable textil con interruptor.",
          imagenUrl: "",
        },
        {
          sku: "HOG-COR-002",
          nombre: "Cortina Blackout Textil a Medida",
          subcategoria: "Textiles",
          marca: "Lumina",
          precio: "",
          stock: "",
          stockControlado: "false",
          disponible: "true",
          destacado: "false",
          descripcionCorta: "Confección a medida; precio según ancho y alto.",
          descripcionLarga: "Bloqueo lumínico del 95% con caída textil suave y aislación térmica.",
          imagenUrl: "",
        },
      ],
    },
  ];

  for (const def of hojasEjemplo) {
    const hoja = workbook.addWorksheet(def.nombre);
    configurarColumnasProductos(hoja, columnasPlantilla);
    for (const fila of def.filas) {
      hoja.addRow(fila);
    }
  }

  const hojaInstrucciones = workbook.addWorksheet("Instrucciones");
  hojaInstrucciones.columns = [
    { header: "Guía de uso de plantilla multi-categoría", key: "tema", width: 34 },
    { header: "Detalle", key: "detalle", width: 80 },
  ];
  estilizarCabecera(hojaInstrucciones);
  hojaInstrucciones.addRow({
    tema: "Pestañas por categoría",
    detalle:
      "Cada pestaña representa una categoría (ej. Electrodomésticos, Perfumes, Hogar). Podés crear nuevas pestañas o renombrarlas. Esta pestaña 'Instrucciones' se ignora automáticamente al importar.",
  });
  hojaInstrucciones.addRow({
    tema: "ID automático",
    detalle:
      "No necesitás escribir IDs manuales. El sistema asigna prod-XXXX automáticamente y evita duplicados emparejando por SKU o por Nombre + Categoría.",
  });
  hojaInstrucciones.addRow({
    tema: "Precio 'A consultar'",
    detalle:
      "Dejá la celda 'precio' vacía o en 0 para mostrar el producto como 'A consultar'.",
  });
  hojaInstrucciones.addRow({
    tema: "Stock opcional (A pedido)",
    detalle:
      "Dejá la celda 'stock' vacía (o poné stockControlado = false) para vender el producto a pedido sin límite estricto de stock.",
  });
  hojaInstrucciones.addRow({
    tema: "Imágenes",
    detalle:
      "Podés pegar una URL directa, un link compartido de Google Drive, una fórmula =IMAGE(\"url\") o insertar una foto directamente sobre la fila del producto en Excel.",
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
