// Reglas de negocio compartidas para productos, importación multi-hoja y ciclo de vida de pedidos

import {
  mapearFilasAProductos,
  type HojaPlanillaEntrada,
} from "@/src/lib/planillas";
import { controlaStock, MAXIMO_SIN_CONTROL_STOCK } from "@/src/lib/stock";
import {
  IMAGEN_PLACEHOLDER,
  normalizarCategoria,
  normalizarImagenUrl,
  normalizarTextoBusqueda,
  sanearYTransformarImagenUrl,
} from "@/src/lib/validacion";
import {
  NoEncontradoError,
  StockInsuficienteError,
  TransicionInvalidaError,
  ValidacionError,
  type CrearPedidoInput,
  type CrearProductoInput,
  type FiltroPedidosRepo,
  type FiltroProductosRepo,
  type ModificarProductoInput,
} from "@/src/server/repositories/types";
import type {
  DetalleFaltanteStock,
  ErrorFilaImportacion,
  ItemPedido,
  ModoImportacion,
  Pedido,
  Producto,
  ResultadoImportacion,
} from "@/src/types/producto";

function redondearMoneda(valor: number): number {
  return Math.round(valor * 100) / 100;
}

function validarImagenEntrada(imagenUrl: unknown): string {
  if (typeof imagenUrl !== "string" || !imagenUrl.trim()) {
    return IMAGEN_PLACEHOLDER;
  }
  const transformada = sanearYTransformarImagenUrl(imagenUrl);
  if (!transformada) {
    throw new ValidacionError(
      "La URL de imagen no es válida. Debe comenzar con '/', 'http://', 'https://' o ser un enlace de Google Drive / =IMAGE(...)."
    );
  }
  return transformada;
}

/**
 * Genera el próximo identificador correlativo `prod-XXXX` sin colisionar con IDs existentes.
 */
export function generarSiguienteIdProducto(existentes: Producto[]): string {
  let maxNumero = 0;
  const idsSet = new Set<string>();

  for (const prod of existentes) {
    const idLimpio = (prod.id || "").trim();
    if (!idLimpio) continue;
    idsSet.add(idLimpio.toLowerCase());

    const match = /^prod-(\d+)$/i.exec(idLimpio);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num < 1_000_000 && num > maxNumero) {
        maxNumero = num;
      }
    }
  }

  let siguiente = maxNumero + 1;
  let candidato = `prod-${String(siguiente).padStart(4, "0")}`;
  while (idsSet.has(candidato.toLowerCase())) {
    siguiente++;
    candidato = `prod-${String(siguiente).padStart(4, "0")}`;
  }
  return candidato;
}

export function filtrarProductos(
  productos: Producto[],
  filtro?: FiltroProductosRepo
): Producto[] {
  const normalizados = productos.map((p) => ({
    ...p,
    categoria: normalizarCategoria(p.categoria || "General"),
    stockControlado: controlaStock(p),
    imagenUrl: normalizarImagenUrl(p.imagenUrl),
  }));

  if (filtro?.soloDisponibles) {
    return normalizados.filter((p) => p.disponible === true);
  }
  return normalizados;
}

export function construirNuevoProducto(
  datos: CrearProductoInput,
  existentes: Producto[]
): Producto {
  const nombre = typeof datos.nombre === "string" ? datos.nombre.trim() : "";
  if (!nombre) {
    throw new ValidacionError("El nombre del producto es obligatorio.");
  }

  const categoria = normalizarCategoria(
    typeof datos.categoria === "string" ? datos.categoria : ""
  );
  if (!categoria) {
    throw new ValidacionError("La categoría del producto es obligatoria.");
  }

  const precioRaw =
    datos.precio === undefined || datos.precio === null ? 0 : Number(datos.precio);
  if (!Number.isFinite(precioRaw) || precioRaw < 0) {
    throw new ValidacionError("El precio debe ser un número mayor o igual a 0.");
  }

  const stockControlado =
    typeof datos.stockControlado === "boolean" ? datos.stockControlado : true;

  let stock = 0;
  if (datos.stock !== undefined && datos.stock !== null && !Number.isNaN(Number(datos.stock))) {
    const stockNum = Number(datos.stock);
    if (!Number.isFinite(stockNum) || !Number.isInteger(stockNum) || stockNum < 0) {
      throw new ValidacionError(
        "El stock debe ser un número entero mayor o igual a 0."
      );
    }
    stock = stockNum;
  } else if (stockControlado) {
    throw new ValidacionError(
      "El stock es obligatorio cuando el control de stock está activado."
    );
  }

  const idCandidato =
    typeof datos.id === "string" && datos.id.trim()
      ? datos.id.trim()
      : generarSiguienteIdProducto(existentes);

  if (existentes.some((p) => p.id.toLowerCase() === idCandidato.toLowerCase())) {
    throw new ValidacionError(`Ya existe un producto con el ID '${idCandidato}'.`);
  }

  const sku =
    typeof datos.sku === "string" && datos.sku.trim() ? datos.sku.trim() : undefined;
  if (sku && existentes.some((p) => p.sku && p.sku.toLowerCase() === sku.toLowerCase())) {
    throw new ValidacionError(`Ya existe otro producto con el SKU '${sku}'.`);
  }

  const descripcionCorta =
    typeof datos.descripcionCorta === "string" ? datos.descripcionCorta.trim() : "";
  const descripcionLarga =
    typeof datos.descripcionLarga === "string" && datos.descripcionLarga.trim()
      ? datos.descripcionLarga.trim()
      : descripcionCorta;

  return {
    id: idCandidato,
    nombre,
    categoria,
    subcategoria:
      typeof datos.subcategoria === "string" && datos.subcategoria.trim()
        ? datos.subcategoria.trim()
        : undefined,
    marca:
      typeof datos.marca === "string" && datos.marca.trim()
        ? datos.marca.trim()
        : undefined,
    precio: redondearMoneda(precioRaw),
    stock,
    stockControlado,
    disponible: typeof datos.disponible === "boolean" ? datos.disponible : true,
    destacado: typeof datos.destacado === "boolean" ? datos.destacado : false,
    descripcionCorta,
    descripcionLarga,
    imagenUrl: validarImagenEntrada(datos.imagenUrl),
    sku,
    atributos: datos.atributos,
  };
}

export function aplicarModificacionProducto(
  actual: Producto,
  datos: ModificarProductoInput,
  otrosProductos: Producto[]
): Producto {
  const nombre =
    datos.nombre !== undefined ? String(datos.nombre).trim() : actual.nombre;
  if (!nombre) {
    throw new ValidacionError("El nombre del producto no puede estar vacío.");
  }

  const categoria =
    datos.categoria !== undefined
      ? normalizarCategoria(String(datos.categoria))
      : actual.categoria;
  if (!categoria) {
    throw new ValidacionError("La categoría del producto no puede estar vacía.");
  }

  const precio = datos.precio !== undefined ? Number(datos.precio) : actual.precio;
  if (!Number.isFinite(precio) || precio < 0) {
    throw new ValidacionError("El precio debe ser un número mayor o igual a 0.");
  }

  const stockControlado =
    datos.stockControlado !== undefined
      ? Boolean(datos.stockControlado)
      : controlaStock(actual);

  const stock = datos.stock !== undefined ? Number(datos.stock) : actual.stock;
  if (!Number.isFinite(stock) || !Number.isInteger(stock) || stock < 0) {
    throw new ValidacionError(
      "El stock debe ser un número entero mayor o igual a 0."
    );
  }

  const sku =
    datos.sku !== undefined
      ? String(datos.sku).trim() || undefined
      : actual.sku;

  if (
    sku &&
    otrosProductos.some(
      (p) => p.id !== actual.id && p.sku && p.sku.toLowerCase() === sku.toLowerCase()
    )
  ) {
    throw new ValidacionError(`Ya existe otro producto con el SKU '${sku}'.`);
  }

  const imagenUrl =
    datos.imagenUrl !== undefined
      ? validarImagenEntrada(datos.imagenUrl)
      : normalizarImagenUrl(actual.imagenUrl);

  const descripcionCorta =
    datos.descripcionCorta !== undefined
      ? String(datos.descripcionCorta).trim()
      : actual.descripcionCorta;

  const descripcionLarga =
    datos.descripcionLarga !== undefined
      ? String(datos.descripcionLarga).trim() || descripcionCorta
      : actual.descripcionLarga;

  return {
    ...actual,
    nombre,
    categoria,
    subcategoria:
      datos.subcategoria !== undefined
        ? String(datos.subcategoria).trim() || undefined
        : actual.subcategoria,
    marca:
      datos.marca !== undefined
        ? String(datos.marca).trim() || undefined
        : actual.marca,
    precio: redondearMoneda(precio),
    stock,
    stockControlado,
    disponible:
      datos.disponible !== undefined ? Boolean(datos.disponible) : actual.disponible,
    destacado:
      datos.destacado !== undefined ? Boolean(datos.destacado) : actual.destacado,
    descripcionCorta,
    descripcionLarga,
    imagenUrl,
    sku,
  };
}

function buscarIndiceExistente(
  lista: Producto[],
  criterio: { id?: string; sku?: string; nombre?: string; categoria?: string }
): number {
  if (criterio.id) {
    const idxPorId = lista.findIndex(
      (p) => p.id.toLowerCase() === criterio.id!.toLowerCase()
    );
    if (idxPorId !== -1) return idxPorId;
  }

  if (criterio.sku) {
    const skuNorm = criterio.sku.trim().toLowerCase();
    const idxPorSku = lista.findIndex(
      (p) => p.sku && p.sku.trim().toLowerCase() === skuNorm
    );
    if (idxPorSku !== -1) return idxPorSku;
  }

  if (criterio.nombre && criterio.categoria) {
    const nombreNorm = normalizarTextoBusqueda(criterio.nombre);
    const catNorm = normalizarTextoBusqueda(normalizarCategoria(criterio.categoria));
    if (nombreNorm && catNorm) {
      return lista.findIndex(
        (p) =>
          normalizarTextoBusqueda(p.nombre) === nombreNorm &&
          normalizarTextoBusqueda(normalizarCategoria(p.categoria)) === catNorm
      );
    }
  }

  return -1;
}

export function aplicarImportacionSobreHojas(
  productosActuales: Producto[],
  hojas: HojaPlanillaEntrada[],
  modo: ModoImportacion
): { productosActualizados: Producto[]; resultado: ResultadoImportacion } {
  const hojasConContenido = hojas.filter((h) => h.filas.length >= 2);
  if (hojasConContenido.length === 0) {
    throw new ValidacionError(
      "La planilla debe contener al menos una hoja con fila de encabezados y una fila de datos."
    );
  }

  const lista: Producto[] = productosActuales.map((p) => ({
    ...p,
    stockControlado: controlaStock(p),
  }));
  const errores: ErrorFilaImportacion[] = [];
  const hojasProcesadas: string[] = [];
  let creados = 0;
  let actualizados = 0;
  let totalFilasProcesadas = 0;
  let imagenesExtraidas = 0;

  for (const hoja of hojasConContenido) {
    let mapeo;
    try {
      mapeo = mapearFilasAProductos(hoja.filas, {
        categoriaPorDefecto: hoja.categoriaPorDefecto,
        mapaImagenesPorFila: hoja.mapaImagenesPorFila,
        mapaErroresImagenPorFila: hoja.mapaErroresImagenPorFila,
        numerosFila: hoja.numerosFila,
        nombreHoja: hoja.nombreHoja,
      });
    } catch (err) {
      const msgBase =
        err instanceof Error ? err.message : "Cabecera inválida.";
      throw new ValidacionError(
        hojasConContenido.length > 1
          ? `Hoja '${hoja.nombreHoja}': ${msgBase}`
          : msgBase
      );
    }

    hojasProcesadas.push(hoja.nombreHoja);
    totalFilasProcesadas += mapeo.totalFilasProcesadas;
    imagenesExtraidas += hoja.mapaImagenesPorFila?.size ?? 0;
    errores.push(...mapeo.errores);

    for (const d of mapeo.items) {
      const idxExistente = buscarIndiceExistente(lista, {
        id: d.id,
        sku: d.sku,
        nombre: d.nombre,
        categoria: d.categoria,
      });

      if (idxExistente !== -1) {
        const actual = lista[idxExistente];
        const actualControlado = controlaStock(actual);
        let nuevoStockControlado = actualControlado;
        let nuevoStock = actual.stock;

        if (modo === "reemplazar") {
          if (d.stockPresente) {
            if (d.stockCeldaVacia) {
              nuevoStockControlado = d.stockControladoExplicito ?? false;
              nuevoStock = 0;
            } else {
              nuevoStockControlado = d.stockControladoExplicito ?? true;
              nuevoStock = d.stock;
            }
          } else if (d.stockControladoExplicito !== undefined) {
            nuevoStockControlado = d.stockControladoExplicito;
          }
        } else {
          // modo === "restock"
          if (d.stockControladoExplicito === false) {
            nuevoStockControlado = false;
            nuevoStock = d.stockCeldaVacia ? actual.stock : d.stock;
          } else if (!d.stockPresente || d.stockCeldaVacia) {
            nuevoStockControlado = d.stockControladoExplicito ?? actualControlado;
            nuevoStock = actual.stock;
          } else {
            nuevoStockControlado = d.stockControladoExplicito ?? true;
            nuevoStock = actualControlado ? actual.stock + d.stock : d.stock;
          }
        }

        const precioActualizado =
          modo === "reemplazar"
            ? d.precioColumnaPresente
              ? redondearMoneda(d.precio)
              : actual.precio
            : d.precioPresente
            ? redondearMoneda(d.precio)
            : actual.precio;

        const actualizado: Producto = {
          ...actual,
          nombre: d.nombre ?? actual.nombre,
          categoria: d.categoria ?? actual.categoria,
          subcategoria:
            d.subcategoria !== undefined
              ? d.subcategoria ||
                (modo === "reemplazar" ? undefined : actual.subcategoria)
              : actual.subcategoria,
          marca:
            d.marca !== undefined
              ? d.marca || (modo === "reemplazar" ? undefined : actual.marca)
              : actual.marca,
          sku: d.sku ?? actual.sku,
          precio: precioActualizado,
          stock: Math.max(0, nuevoStock),
          stockControlado: nuevoStockControlado,
          disponible:
            d.disponible !== undefined ? d.disponible : actual.disponible,
          destacado: d.destacado !== undefined ? d.destacado : actual.destacado,
          descripcionCorta:
            d.descripcionCorta !== undefined &&
            (modo === "reemplazar" || d.descripcionCorta !== "")
              ? d.descripcionCorta
              : actual.descripcionCorta,
          descripcionLarga:
            d.descripcionLarga !== undefined &&
            (modo === "reemplazar" || d.descripcionLarga !== "")
              ? d.descripcionLarga
              : actual.descripcionLarga,
          imagenUrl:
            d.tieneImagenExplicita && d.imagenUrl
              ? d.imagenUrl
              : actual.imagenUrl,
        };

        lista[idxExistente] = actualizado;
        actualizados++;
      } else {
        const referencia = d.sku || d.id || d.nombre || undefined;
        if (!d.nombre) {
          errores.push({
            fila: d.numeroFila,
            hoja: d.hoja,
            motivo:
              "Falta el campo obligatorio 'nombre' para crear producto nuevo.",
            referencia,
          });
          continue;
        }
        if (!d.categoria) {
          errores.push({
            fila: d.numeroFila,
            hoja: d.hoja,
            motivo:
              "Falta la categoría del producto (indicá columna 'categoria' o usá una pestaña por categoría).",
            referencia,
          });
          continue;
        }

        const nuevoId =
          d.id && !lista.some((p) => p.id.toLowerCase() === d.id!.toLowerCase())
            ? d.id
            : generarSiguienteIdProducto(lista);

        const nuevo: Producto = {
          id: nuevoId,
          sku: d.sku,
          nombre: d.nombre,
          categoria: d.categoria,
          subcategoria: d.subcategoria,
          marca: d.marca,
          precio: redondearMoneda(d.precio),
          stock: d.stock,
          stockControlado: d.stockControlado,
          disponible: d.disponible ?? true,
          destacado: d.destacado ?? false,
          descripcionCorta: d.descripcionCorta ?? "",
          descripcionLarga: d.descripcionLarga || d.descripcionCorta || "",
          imagenUrl: d.imagenUrl || IMAGEN_PLACEHOLDER,
        };

        lista.unshift(nuevo);
        creados++;
      }
    }
  }

  return {
    productosActualizados: lista,
    resultado: {
      creados,
      actualizados,
      omitidos: errores.length,
      errores,
      totalFilasProcesadas,
      hojasProcesadas,
      imagenesExtraidas,
    },
  };
}

export function aplicarImportacionSobreProductos(
  productosActuales: Producto[],
  filas: string[][],
  modo: ModoImportacion
): { productosActualizados: Producto[]; resultado: ResultadoImportacion } {
  return aplicarImportacionSobreHojas(
    productosActuales,
    [{ nombreHoja: "CSV", filas }],
    modo
  );
}

function generarSiguienteCodigoPedido(pedidosExistentes: Pedido[]): string {
  let maxNumero = 0;
  for (const ped of pedidosExistentes) {
    const match = /^PED-(\d+)$/i.exec(ped.id.trim());
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > maxNumero) {
        maxNumero = num;
      }
    }
  }
  const siguiente = maxNumero + 1;
  return `PED-${String(siguiente).padStart(4, "0")}`;
}

export function filtrarPedidos(
  pedidos: Pedido[],
  filtro?: FiltroPedidosRepo
): Pedido[] {
  const ordenados = [...pedidos].sort(
    (a, b) =>
      new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime()
  );

  return ordenados.filter((ped) => {
    if (filtro?.estado && ped.estado !== filtro.estado) {
      return false;
    }
    if (filtro?.q && filtro.q.trim()) {
      const q = normalizarTextoBusqueda(filtro.q);
      const coincideId = normalizarTextoBusqueda(ped.id).includes(q);
      const coincideCliente = normalizarTextoBusqueda(ped.cliente.nombre).includes(q);
      if (!coincideId && !coincideCliente) {
        return false;
      }
    }
    return true;
  });
}

export function crearPedidoSobreEstado(
  productos: Producto[],
  pedidosExistentes: Pedido[],
  datos: CrearPedidoInput
): Pedido {
  const nombreCliente =
    typeof datos.cliente?.nombre === "string" ? datos.cliente.nombre.trim() : "";
  if (!nombreCliente) {
    throw new ValidacionError(
      "El nombre del cliente es obligatorio para registrar el pedido."
    );
  }

  if (!Array.isArray(datos.items) || datos.items.length === 0) {
    throw new ValidacionError("El pedido debe contener al menos un producto.");
  }

  const cantidadesPorId = new Map<string, number>();
  for (const item of datos.items) {
    const id = typeof item?.productoId === "string" ? item.productoId.trim() : "";
    const cantidad = Number(item?.cantidad);
    if (!id || !Number.isInteger(cantidad) || cantidad <= 0) {
      throw new ValidacionError(
        "Cada ítem del pedido debe tener un productoId válido y una cantidad entera positiva."
      );
    }
    cantidadesPorId.set(id, (cantidadesPorId.get(id) ?? 0) + cantidad);
  }

  const mapaProductos = new Map(productos.map((p) => [p.id, p]));
  const faltantes: DetalleFaltanteStock[] = [];
  const itemsCongelados: ItemPedido[] = [];

  for (const [productoId, cantidad] of cantidadesPorId.entries()) {
    const prod = mapaProductos.get(productoId);
    if (!prod) {
      faltantes.push({
        productoId,
        nombre: `Producto (${productoId})`,
        solicitado: cantidad,
        disponible: 0,
        motivo: "El producto ya no existe en el catálogo.",
      });
      continue;
    }

    if (!prod.disponible) {
      faltantes.push({
        productoId: prod.id,
        nombre: prod.nombre,
        solicitado: cantidad,
        disponible: 0,
        motivo: "El producto fue desactivado por la tienda.",
      });
      continue;
    }

    if (controlaStock(prod)) {
      if (prod.stock < cantidad) {
        faltantes.push({
          productoId: prod.id,
          nombre: prod.nombre,
          solicitado: cantidad,
          disponible: prod.stock,
          motivo:
            prod.stock <= 0
              ? "Producto agotado."
              : `Stock insuficiente (quedan ${prod.stock} unidades).`,
        });
        continue;
      }
    } else if (cantidad > MAXIMO_SIN_CONTROL_STOCK) {
      faltantes.push({
        productoId: prod.id,
        nombre: prod.nombre,
        solicitado: cantidad,
        disponible: MAXIMO_SIN_CONTROL_STOCK,
        motivo: `Máximo ${MAXIMO_SIN_CONTROL_STOCK} unidades por pedido para artículos a pedido.`,
      });
      continue;
    }

    const precioUnitario = Number.isFinite(prod.precio)
      ? redondearMoneda(Math.max(0, prod.precio))
      : 0;
    const subtotal = redondearMoneda(precioUnitario * cantidad);

    itemsCongelados.push({
      productoId: prod.id,
      sku: prod.sku,
      nombre: prod.nombre,
      precioUnitario,
      cantidad,
      subtotal,
    });
  }

  if (faltantes.length > 0) {
    throw new StockInsuficienteError(
      "Algunos productos del carrito cambiaron de stock o ya no están disponibles.",
      faltantes
    );
  }

  const total = redondearMoneda(
    itemsCongelados.reduce((acc, item) => acc + item.subtotal, 0)
  );

  return {
    id: generarSiguienteCodigoPedido(pedidosExistentes),
    fechaCreacion: new Date().toISOString(),
    estado: "Pendiente",
    items: itemsCongelados,
    total,
    cliente: {
      nombre: nombreCliente,
      direccion:
        typeof datos.cliente.direccion === "string" &&
        datos.cliente.direccion.trim()
          ? datos.cliente.direccion.trim()
          : undefined,
      observaciones:
        typeof datos.cliente.observaciones === "string" &&
        datos.cliente.observaciones.trim()
          ? datos.cliente.observaciones.trim()
          : undefined,
    },
  };
}

export function confirmarPedidoSobreEstado(
  productos: Producto[],
  pedidos: Pedido[],
  id: string
): {
  pedidoActualizado: Pedido;
  productosActualizados: Producto[];
  pedidosActualizados: Pedido[];
} {
  const idxPedido = pedidos.findIndex((p) => p.id === id);
  if (idxPedido === -1) {
    throw new NoEncontradoError(`No se encontró el pedido '${id}'.`);
  }

  const pedido = pedidos[idxPedido];
  if (pedido.estado !== "Pendiente") {
    throw new TransicionInvalidaError(
      `Solo se pueden confirmar pedidos en estado Pendiente (estado actual: ${pedido.estado}).`
    );
  }

  const mapaProductos = new Map(productos.map((p) => [p.id, { ...p }]));
  const faltantes: DetalleFaltanteStock[] = [];

  for (const item of pedido.items) {
    const prod = mapaProductos.get(item.productoId);
    if (!prod) {
      faltantes.push({
        productoId: item.productoId,
        nombre: item.nombre,
        solicitado: item.cantidad,
        disponible: 0,
        motivo: "El producto fue eliminado del inventario.",
      });
      continue;
    }

    if (controlaStock(prod) && prod.stock < item.cantidad) {
      faltantes.push({
        productoId: prod.id,
        nombre: prod.nombre,
        solicitado: item.cantidad,
        disponible: prod.stock,
        motivo: `Stock actual (${prod.stock}) insuficiente para confirmar ${item.cantidad} u.`,
      });
    }
  }

  if (faltantes.length > 0) {
    throw new StockInsuficienteError(
      "No hay stock suficiente para confirmar este pedido. No se descontaron unidades.",
      faltantes
    );
  }

  for (const item of pedido.items) {
    const prod = mapaProductos.get(item.productoId)!;
    if (controlaStock(prod)) {
      prod.stock = Math.max(0, prod.stock - item.cantidad);
    }
  }

  const pedidoActualizado: Pedido = {
    ...pedido,
    estado: "Confirmado",
    fechaConfirmacion: new Date().toISOString(),
  };

  const pedidosActualizados = pedidos.map((p, idx) =>
    idx === idxPedido ? pedidoActualizado : p
  );
  const productosActualizados = productos.map(
    (p) => mapaProductos.get(p.id) ?? p
  );

  return { pedidoActualizado, productosActualizados, pedidosActualizados };
}

export function cancelarPedidoSobreEstado(
  productos: Producto[],
  pedidos: Pedido[],
  id: string
): {
  pedidoActualizado: Pedido;
  productosActualizados: Producto[];
  pedidosActualizados: Pedido[];
} {
  const idxPedido = pedidos.findIndex((p) => p.id === id);
  if (idxPedido === -1) {
    throw new NoEncontradoError(`No se encontró el pedido '${id}'.`);
  }

  const pedido = pedidos[idxPedido];
  if (pedido.estado === "Cancelado") {
    throw new TransicionInvalidaError("El pedido ya se encuentra cancelado.");
  }

  const mapaProductos = new Map(productos.map((p) => [p.id, { ...p }]));

  if (pedido.estado === "Confirmado") {
    for (const item of pedido.items) {
      const prod = mapaProductos.get(item.productoId);
      if (prod && controlaStock(prod)) {
        prod.stock = prod.stock + item.cantidad;
      }
    }
  }

  const pedidoActualizado: Pedido = {
    ...pedido,
    estado: "Cancelado",
    fechaCancelacion: new Date().toISOString(),
  };

  const pedidosActualizados = pedidos.map((p, idx) =>
    idx === idxPedido ? pedidoActualizado : p
  );
  const productosActualizados = productos.map(
    (p) => mapaProductos.get(p.id) ?? p
  );

  return { pedidoActualizado, productosActualizados, pedidosActualizados };
}
