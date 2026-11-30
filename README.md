# Catálogo Digital General

Catálogo web **sin marca** (white-label) para mostrar productos cargados en una planilla de Google Sheets. El cliente arma una lista de consulta (carrito) y la envía por **WhatsApp** al número configurado para confirmar **disponibilidad y precio vigente**.

---

## Flujo del cliente

1. Explora el catálogo (búsqueda, filtro por categoría y orden).
2. Agrega a su consulta los productos que le interesan (con precio de referencia o "A consultar").
3. Envía la consulta: se abre WhatsApp con un mensaje con el detalle de productos y cantidades.

## Puesta en marcha local

```bash
npm install
cp .env.example .env.local   # en Windows: copy .env.example .env.local
npm run dev
```

- Catálogo: `http://localhost:3000`

Sin `NEXT_PUBLIC_CATALOG_CSV_URL` se muestran productos de ejemplo (`src/data/productos-ejemplo.ts`).

## Variables de entorno (`.env.local`)

| Variable | Descripción |
| --- | --- |
| `NEXT_PUBLIC_STORE_NAME` | Nombre que se muestra en la cabecera |
| `NEXT_PUBLIC_STORE_SUBTITLE` / `NEXT_PUBLIC_STORE_DESCRIPTION` | Textos de presentación |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Número que recibe las consultas, solo dígitos (ej. `5491100000000`) |
| `NEXT_PUBLIC_CATALOG_CSV_URL` | URL de la planilla de Google Sheets |
| `NEXT_PUBLIC_CURRENCY_CODE` / `NEXT_PUBLIC_CURRENCY_SYMBOL` | Moneda de los precios de referencia |

## Conectar Google Sheets

1. Importá `docs/plantilla-google-sheets.csv` en una planilla nueva (o usá esos encabezados).
2. Opción A: **Archivo → Compartir → Publicar en la web → CSV** y copiá el enlace.
   Opción B: compartí la planilla como "Cualquier persona con el enlace (lector)" y copiá la URL normal (`.../edit#gid=0`); se convierte sola a CSV.
3. Pegá el enlace en `NEXT_PUBLIC_CATALOG_CSV_URL`. Todo cambio que hagas en la planilla se refleja en la web automáticamente (se revalida cada 30 segundos).

### Columnas soportadas

Los encabezados no distinguen mayúsculas ni acentos (`Categoría` = `categoria`).

| Columna | Obligatoria | Notas |
| --- | --- | --- |
| `nombre` | Sí | Filas sin nombre se ignoran |
| `id` / `sku` | No | Código del producto (se incluye en el mensaje) |
| `categoria` | No | Por defecto `General` |
| `precio` | No | Vacío o `0` → se muestra "A consultar" |
| `stock` | No | Vacío → sin control de stock (se consulta). `0` → Agotado |
| `disponible` | No | `no` oculta el producto del catálogo |
| `destacado` | No | `si` lo ordena primero |
| `marca`, `descripcionCorta`, `descripcionLarga`, `imagenUrl` | No | Sin imagen se usa un placeholder genérico |

## Estructura

- `app/`: página principal del catálogo.
- `src/components/`: catálogo, tarjetas, modal de detalle, carrito de consulta, navbar y footer.
- `src/config/site.ts`: configuración leída de variables de entorno.
- `src/services/productos.ts`: lectura y parseo de Google Sheets (con respaldo local).
- `src/lib/formato.ts`: formato de precios y mensajes de WhatsApp.
- `src/lib/stock.ts`: reglas de stock compartidas.

## Trabajo en equipo (ramas)

| Rama | Responsable | Foco |
| --- | --- | --- |
| `main` | — | Versión estable, se actualiza vía merge/PR |
| `rama_agus_desarrollo` | Agus | Base inicial e integraciones |
| `rama_mati_desarrollo` | Matías | Catálogo, carrito de consulta, WhatsApp y Google Sheets |

Antes de abrir un PR a `main`, traer los últimos cambios (`git fetch` + `git merge origin/main`) y verificar con `npm run build` y `npm run lint`.
