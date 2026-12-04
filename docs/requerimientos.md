# Documento de Requerimientos — Catálogo Digital General

**Proyecto:** Catálogo Web General Multirubro  
**Rama base analizada:** `rama_agus_desarrollo` (commit base `74e8a6a`; Fase 1 implementada en `6c98577`)  
**Stack técnico verificado (`package.json`):** Next.js `16.3.6` (App Router), React `19.2.8`, TypeScript `^5`, Tailwind CSS `^4`, `lucide-react` `^1.48.0`, `exceljs` `^4.4.0`.  
**Estado del documento:** Especificación actualizada y aprobada por Agustín (Fase 1 `RF-01`–`RF-16` / `RNF-01`–`RNF-06` implementada y verificada en `6c98577`; Fase 2 `RF-17`–`RF-21`, `RNF-07` y ajustes listos para implementación).

---

## 1. Contexto, Entendimiento y Restricciones

### 1.1 Resumen de entendimiento
Se desarrolla una aplicación web de catálogo digital genérico y multirubro, tomada originalmente de la plantilla `timelux-landing`, para permitir a un comercio exhibir sus productos agrupados por categorías, controlar disponibilidad y stock desde un panel administrativo (`/admin`), recibir pedidos de compradores a través de WhatsApp y gestionar el ciclo de confirmación/cancelación de esos pedidos impactando en el inventario.

En la **Fase 1** (`6c98577` en `rama_agus_desarrollo`), se completó la limpieza de la marca anterior, la conexión del catálogo público con persistencia local atómica en `data/`, el carrito con reconciliación, el ciclo de pedidos (`Pendiente`, `Confirmado`, `Cancelado`), el panel `/admin` protegido por sesión y la base de importación/exportación `.csv`/`.xlsx` más el adaptador `google-sheets`.

En esta actualización (**Fase 2**), se incorporan las ampliaciones aprobadas por Agustín combinando los puntos fuertes de `rama_mati_desarrollo` (precios `"A consultar"`, productos disponibles a pedido sin control estricto de stock y mensaje natural de WhatsApp) con nuevas capacidades operativas y estéticas: planillas multi-hoja por categoría, extracción de imágenes embebidas en `.xlsx`, soporte de links de Google Drive y subida directa de imágenes desde PC, generación automática de `id` (`prod-XXXX`) con emparejamiento inteligente, sincronización bidireccional con `data/catalogo.xlsx` y rediseño visual **"Concept Store Editorial"**.

### 1.2 Restricciones actuales
- **Entorno de trabajo local:** el sistema se desarrolla y valida únicamente en entorno local (`http://localhost:3000`); todavía no está definido el hosting de producción.
- **Sin datos comerciales definitivos del cliente:** aún no se cuenta con el nombre comercial final, el teléfono real de WhatsApp del negocio ni su planilla real de Google Sheets o Excel. Toda prueba y configuración inicial debe usar variables de entorno (`.env.local`) y valores ficticios de ejemplo.
- **Privacidad y control de dependencias:** no deben versionarse credenciales, teléfonos reales ni archivos operativos o imágenes de clientes en `data/`. Para `.xlsx` ya se encuentra aprobada e instalada `exceljs` (`^4.4.0`); cualquier nueva dependencia externa adicional requiere aprobación explícita previa antes de instalarse.

### 1.3 Actores del sistema
| Actor | Rol | Capacidades principales |
| --- | --- | --- |
| **Comprador** | Usuario visitante del catálogo público (`/`) sin registro ni inicio de sesión | Explorar productos activos, filtrar por categoría/rubro y disponibilidad, buscar, ordenar (con ítems `"A consultar"` al final en `Menor precio`), ver detalle, armar pedido en el carrito respetando stock vigente o tope a pedido (`99`), enviar pedido registrado como `Pendiente` y abrir WhatsApp con el mensaje natural, código `PED-XXXX` y detalle del pedido. |
| **Administrador / Dueño** | Operador autorizado del panel `/admin` | Gestionar productos (alta con `id` automático, edición, subida de imágenes desde PC o URL/Drive, control opcional de stock, precio opcional `"A consultar"`, activación/desactivación, eliminación), elegir o crear categorías, realizar restock individual o masivo (`.csv` / `.xlsx` multi-hoja), descargar plantilla `.xlsx` multi-hoja, exportar inventario multi-hoja, sincronizar desde `data/catalogo.xlsx` y gestionar pedidos (`Pendiente`, `Confirmado`, `Cancelado`). |

### 1.4 Alcance y No-objetivos (Fuera de alcance actual)
**Dentro del alcance actual:**
1. Identidad multirubro genérica configurable por variables de entorno, sin rastros de la marca previa (`timelux-landing`), y rediseño visual **"Concept Store Editorial"** (`RNF-07`).
2. Catálogo público conectado a persistencia real, con filtros por categoría, búsqueda, ordenamiento, productos `"A consultar"` y soporte de artículos disponibles a pedido (`stockControlado === false`).
3. Panel `/admin` con CRUD real de productos/categorías, generación automática de `id` (`prod-XXXX`), subida de imágenes desde PC (`POST /api/imagenes`), restock individual, descarga de plantilla multi-hoja y gestión de pedidos.
4. Importación/exportación `.csv` y `.xlsx` multi-hoja por categoría (+ pestaña `Pedidos`), extracción automática de imágenes embebidas en `.xlsx` hacia `data/uploads/`, soporte de `=IMAGE("url")` y enlaces de Google Drive, y emparejamiento inteligente (`id` → `sku` → `nombre + categoría`).
5. Sincronización bidireccional local con archivo maestro `data/catalogo.xlsx` ante operaciones en `/admin`, transiciones de pedido y botón explícito de sincronización manual.
6. Ciclo completo de pedido: carrito validado contra catálogo real → creación de pedido local en estado `Pendiente` + envío por WhatsApp con formato natural → confirmación/cancelación en `/admin` con descuento/reposición condicional según `stockControlado`.
7. Capa de repositorio desacoplada con implementación `local` activa por defecto y adaptador `google-sheets` (Google Sheets API v4 en servidor, multi-hoja por categoría) preparado para activarse mediante `.env.local`.

**Fuera de alcance explícito por ahora:**
- Descuentos, cupones y promociones (se definirán recién luego de conversar con el cliente).
- Pasarelas de pago online o cobros electrónicos integrados.
- Envío automático de correos electrónicos (emails transaccionales).
- Despliegue definitivo a producción.
- Conexión a una hoja de Google Sheets real o número telefónico real del cliente.
- Registro de cuentas, perfiles o historial de compras para compradores.
- Gestión de stock independiente por variantes combinadas (por ejemplo, talle/color por separado).

---

## 2. Registro de Decisiones Aprobadas

| ID | Decisión aprobada | Motivo / Impacto en el diseño |
| --- | --- | --- |
| `DEC-01` | **Catálogo genérico multirubro sin marca** | Eliminar los 9 activos residuales de Timelux en `public/`, usar un placeholder genérico propio y mover el teléfono hardcodeado en `src/config/site.ts` a variables de entorno con número ficticio de prueba. |
| `DEC-02` | **CRUD real persistido y categorías dinámicas** | Conectar `app/page.tsx`, `app/api/productos/route.ts` y `app/admin/page.tsx` al mismo repositorio persistente, permitiendo activar/desactivar (`disponible`), crear categorías nuevas desde el alta/edición y reflejar cambios al instante en la tienda pública. |
| `DEC-03` | **Pedidos `Pendiente` + descuento de stock al confirmar** | Registrar cada envío del comprador como pedido `Pendiente` con código único sin descontar stock aún, derivar a WhatsApp y descontar existencias únicamente cuando el dueño pasa el pedido a `Confirmado` en `/admin` (solo en productos con `stockControlado !== false`). |
| `DEC-04` | **Persistencia local + Restock CSV/XLSX + Adaptador Google Sheets API v4** | Trabajar en `data/` local mientras no exista la planilla del cliente, habilitar restock individual, importación/exportación `.csv` y `.xlsx` (`exceljs`), y abstraer la persistencia tras una interfaz común para conectar Google Sheets API v4 con cuenta de servicio en servidor por variables de entorno. |
| `DEC-05` | **Exclusiones iniciales de alcance** | Postergar descuentos, cupones, promociones, pagos online, emails y despliegue productivo hasta contar con definiciones del cliente final. |
| `DEC-06` | **Estructura multi-hoja por categoría en Excel y Google Sheets (`RF-17`)** | Cada pestaña de `.xlsx` / Google Sheets representa una categoría (ignorando `Pedidos`, `Config`, `Instrucciones`, `Ayuda`), manteniendo compatibilidad con hojas únicas genéricas que usen columna `categoria`, exportación multi-hoja (+ `Pedidos`) y plantilla de ejemplo descargable en `/admin`. |
| `DEC-07` | **Soporte unificado de imágenes: embebidas, Drive, URLs y subida PC (`RF-18`)** | Extraer imágenes embebidas de `.xlsx` a `data/uploads/`, servirlas por `/api/imagenes/[nombre]`, convertir links compartidos de Google Drive y fórmulas `=IMAGE("url")`, y ofrecer subida directa desde PC (`POST /api/imagenes`) en `/admin`. |
| `DEC-08` | **ID automático `prod-XXXX` y emparejamiento inteligente (`RF-19`)** | Evitar que el cliente escriba IDs manuales generando `prod-XXXX` automáticamente y evitando duplicados al importar mediante el orden `id` → `sku` (sin distinguir mayúsculas) → `(nombre + categoría normalizados)`. |
| `DEC-09` | **Sincronización bidireccional con `data/catalogo.xlsx` (`RF-20`)** | Mantener un archivo maestro `data/catalogo.xlsx` actualizado automáticamente tras operaciones en `/admin` y transiciones de pedido, sumando un botón en `/admin` para re-sincronizar cambios manuales desde la planilla local. |
| `DEC-10` | **Integración de mejoras de experiencia comercial de `rama_mati_desarrollo` (`RF-21`)** | Soportar precio vacío/`0` como `"A consultar"`, stock opcional (`stockControlado?: boolean`) mostrado como disponible a pedido con tope de `99` por pedido, y mensaje natural de WhatsApp con `PED-XXXX`, `SKU` y detalle claro. |
| `DEC-11` | **Identidad visual "Concept Store Editorial" (`RNF-07`)** | Superar la estética genérica aplicando paleta piedra claro/petróleo/cálido, tipografías `Fraunces` + `Plus Jakarta Sans`, hero asimétrico con vitrina real de hasta 3 destacados, tarjetas `4:5` limpias y `/admin` alineado al mismo sistema visual. |

---

## 3. Requerimientos Funcionales (`RF`)

### 3.1 Identidad, configuración y limpieza de marca

#### `RF-01` — Limpieza de marca residual e identidad configurable
- **Prioridad:** Alta
- **Descripción:** El sistema debe presentarse como un catálogo digital multirubro genérico configurable por variables de entorno (nombre de tienda, subtítulo, descripción y moneda), sin referencias visuales ni archivos de la marca anterior (`Timelux`).
- **Criterios de aceptación:**
  1. No deben quedar en `public/` los archivos residuales de la marca anterior (`hero-perfumeria.jpg`, `isotipo-timelux-blanco.png`, `logo-sinFondo.png`, `logo-timelux-blanco.png`, `logo.png`, `placeholder-perfume.svg`, `Timelux.png`, `TimeluxBlanco-sinFondo.png`, `Timelux_Blanco-sinFondo.png`).
  2. Debe existir una imagen de respaldo genérica local (`public/placeholder-producto.svg`) usada por defecto cuando un producto no tenga imagen o falle su carga.
  3. Debe existir un archivo `.env.example` versionado con claves de ejemplo y valores ficticios para desarrollo local.

#### `RF-02` — Configuración de WhatsApp sin número real hardcodeado
- **Prioridad:** Alta
- **Descripción:** El número destinatario de WhatsApp debe leerse exclusivamente desde variables de entorno (`.env.local`), sin ningún teléfono de respaldo hardcodeado en `src/config/site.ts`.
- **Criterios de aceptación:**
  1. `src/config/site.ts` no debe contener ningún número telefónico fijo real ni ficticio usable como fallback silencioso para producción.
  2. En desarrollo local, `.env.local` utiliza un número ficticio (por ejemplo `5490000000000`).
  3. Si la variable de WhatsApp está vacía o sin configurar, el sistema no genera enlaces `wa.me/` vacíos y muestra un aviso controlado indicando que falta configurar el número de contacto.

---

### 3.2 Catálogo público

#### `RF-03` — Catálogo público sincronizado con persistencia real
- **Prioridad:** Alta
- **Descripción:** La vista pública (`app/page.tsx`) debe obtener los productos desde la capa de repositorio activa (local por defecto) y mostrar únicamente los productos habilitados para la venta (`disponible === true`), reflejando precios numéricos o `"A consultar"` y estados de stock controlado o disponible a pedido.
- **Criterios de aceptación:**
  1. Cualquier creación, modificación, cambio de stock, cambio de control de stock, cambio de estado `disponible` o eliminación realizada en `/admin` (o sincronizada desde `data/catalogo.xlsx`) se refleja de inmediato al recargar `/` o consultar la API pública.
  2. Ningún producto con `disponible === false` aparece en la grilla pública, en el buscador ni en el conteo de categorías.
  3. Los productos con `disponible === true`, `stockControlado !== false` y `stock === 0` se muestran marcados como `Agotado` e impiden agregar unidades al carrito.
  4. Los productos con `disponible === true` y `stockControlado === false` se muestran como disponibles a pedido (`A pedido`), nunca como `Agotado`, y permiten agregar unidades al carrito (`RF-21`).
  5. Los productos con `precio === 0` (o sin precio cargado) se muestran con la etiqueta `"A consultar"` en lugar de `$ 0`.

#### `RF-04` — Filtrado por categoría, búsqueda y ordenamiento
- **Prioridad:** Alta
- **Descripción:** El comprador debe poder explorar el catálogo filtrando por categoría/rubro, filtrando por disponibilidad, buscando por texto libre y ordenando resultados.
- **Criterios de aceptación:**
  1. El selector de categorías se genera dinámicamente a partir de las categorías existentes entre productos con `disponible === true` e incluye la opción `Todas` con su conteo real.
  2. El filtro de disponibilidad ("solo disponibles / con stock") incluye productos con stock controlado (`stockControlado !== false && stock > 0`) y productos disponibles a pedido (`stockControlado === false`), excluyendo productos `Agotado`.
  3. El buscador filtra de manera insensible a mayúsculas/acentos básicos por `nombre`, `categoria`, `subcategoria`, `marca`, `descripcionCorta` y `sku`.
  4. El ordenamiento soporta al menos: `Destacados`, `Menor precio`, `Mayor precio` y `Nombre (A–Z)`. Al ordenar por `Menor precio`, los productos con precio `"A consultar"` (`precio <= 0`) se ubican siempre al final del listado (`RF-21`).
  5. Si la combinación de filtros no arroja resultados, se muestra un estado vacío con botón para restablecer filtros.

#### `RF-05` — Detalle de producto e indicadores consistentes de stock
- **Prioridad:** Alta
- **Descripción:** Al abrir el modal de detalle de un producto, el comprador visualiza toda la ficha del artículo y puede elegir cantidad dentro del margen permitido (stock restante o tope operativo a pedido), o consultar por ese producto vía WhatsApp.
- **Criterios de aceptación:**
  1. El modal muestra nombre, categoría, subcategoría (si aplica), marca (si aplica), SKU (si aplica), precio unitario (o `"A consultar"` cuando `precio === 0`), descripción completa/corta e imagen con respaldo local si falla la carga.
  2. En productos con stock controlado (`stockControlado !== false`), cuando `stockRestante` (stock del producto menos cantidad ya en el carrito) es `0` pero el producto tiene stock `> 0`, el indicador informa que el usuario ya alcanzó el máximo disponible en su carrito y **nunca** muestra textos erróneos como `"¡Quedan 0 disponibles!"`.
  3. En productos sin control estricto (`stockControlado === false`), el indicador muestra `"Disponible a pedido"` y el selector permite cantidades entre `1` y `99 - cantidadEnCarrito` (tope operativo de `99` unidades por pedido).
  4. En productos con stock controlado, el selector de cantidad bloquea valores menores a `1` o mayores a `stockRestante`.

---

### 3.3 Carrito y generación de pedidos

#### `RF-06` — Carrito de compras con validación de stock y reconciliación
- **Prioridad:** Alta
- **Descripción:** El comprador puede agregar productos al carrito desde tarjetas o modal, modificar cantidades y eliminar artículos, manteniendo coherencia permanente entre `localStorage` y el inventario real del servidor.
- **Criterios de aceptación:**
  1. No se pueden agregar artículos con `disponible === false`.
  2. Para productos con stock controlado (`stockControlado !== false`), no se puede agregar ni incrementar un artículo por encima de su `stock` real, ni agregar artículos con `stock <= 0`.
  3. Para productos sin control de stock (`stockControlado === false`), se pueden agregar y modificar cantidades entre `1` y `99` unidades por pedido aunque `stock` sea `0` (`RF-21`).
  4. Ningún ítem permanece en el carrito con `cantidad <= 0`; reducir la cantidad a `0` elimina el ítem del carrito.
  5. Al iniciar la aplicación en el navegador (hidratación desde `localStorage`) y al confirmar un pedido, el carrito se reconcilia con los datos reales vigentes en el servidor: actualiza precio/nombre/`stockControlado` si cambiaron, ajusta la cantidad si disminuyó el stock controlado o si el tope es `99`, y retira o notifica ítems agotados, desactivados o eliminados.
  6. El resumen del carrito muestra `"A consultar"` para los ítems con `precio === 0` y calcula el subtotal/total únicamente sobre los ítems con precio definido (`precio > 0`).

#### `RF-07` — Registro de pedido en estado `Pendiente` y apertura de WhatsApp
- **Prioridad:** Alta
- **Descripción:** Al finalizar la compra desde el carrito, el sistema debe registrar primero el pedido en el servidor en estado `Pendiente` (sin descontar stock) y luego abrir WhatsApp con el mensaje natural estructurado incluyendo el código/ID del pedido generado.
- **Criterios de aceptación:**
  1. Antes de crear el pedido, el servidor valida que el carrito no esté vacío, que todos los productos existan y estén con `disponible === true`; si `stockControlado !== false`, valida `stock >= cantidad`; si `stockControlado === false`, valida que `cantidad` sea un entero entre `1` y `99`. Además recalcula subtotales y `total` usando los precios vigentes en el repositorio (nunca confiando en precios enviados por el cliente y tratando `precio === 0` como `"A consultar"`).
  2. Si algún ítem no cumple la validación (por cambio de stock, desactivación o exceso sobre el tope `99`), el endpoint devuelve error `409 Conflict` (o `400`) con el detalle de los productos afectados y no crea el pedido.
  3. Si la validación es exitosa, el servidor persiste el pedido con: `id`/código único legible (`PED-XXXX`), `fechaCreacion`, `estado: "Pendiente"`, lista de ítems congelados (`productoId`, `sku`, `nombre`, `precioUnitario`, `cantidad`, `subtotal`), `total` y datos del comprador (`nombre` obligatorio, `direccion` y `observaciones` opcionales).
  4. Al crear el pedido **no se descuenta stock** del inventario.
  5. Con el código `PED-XXXX` retornado por el servidor, el cliente construye el enlace `https://wa.me/<numero>?text=...` respetando el formato natural definido en `RF-21` (saludo inicial, código `PED-XXXX`, SKU, detalle de precios o `"A consultar"`, total de ítems con precio y datos del cliente) y ofrece acceso directo en pantalla por si el navegador bloquea la apertura automática.

---

### 3.4 Panel `/admin` — Productos, categorías y restock

#### `RF-08` — Protección de acceso al panel `/admin` y endpoints administrativos
- **Prioridad:** Alta
- **Descripción:** El acceso a la interfaz de gestión en `/admin` y a las operaciones administrativas (escritura de productos, subida de imágenes, importación/exportación, descarga de plantilla, sincronización local y gestión de pedidos) debe requerir autenticación administrativa configurada en el servidor.
- **Criterios de aceptación:**
  1. Si el usuario no está autenticado como administrador, `/admin` solicita la clave de acceso configurada en `.env.local` (`ADMIN_PASSWORD`) antes de mostrar datos operativos o acciones de escritura.
  2. Las rutas API administrativas (`/api/productos` para mutaciones, `POST /api/imagenes`, `/api/pedidos` para listado y cambio de estado, importación, exportación, descarga de plantilla y sincronización local) rechazan con `401 Unauthorized` cualquier petición sin sesión administrativa válida.
  3. El endpoint público de creación de pedido (`POST /api/pedidos`), la lectura pública de catálogo activo y la lectura pública controlada de imágenes locales (`GET /api/imagenes/[nombre]`) permanecen accesibles al `Comprador` sin autenticación administrativa.

#### `RF-09` — CRUD completo de productos y creación/selección de categorías
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder crear, editar, activar/desactivar (`disponible`) y eliminar productos desde `/admin`, seleccionando una categoría existente o creando una nueva en el momento, con generación automática de `id`, precio opcional y control de stock opcional.
- **Criterios de aceptación:**
  1. El formulario de alta/edición permite elegir una categoría existente de una lista desplegable o ingresar el nombre de una categoría nueva (normalizando espacios sobrantes).
  2. El `id` (`prod-XXXX`) se genera automáticamente al crear el producto (`RF-19`); el usuario nunca está obligado a escribirlo manualmente.
  3. Permite editar: `nombre` (obligatorio), `categoria` (obligatoria), `subcategoria`, `marca`, `sku`, `precio` (opcional / `>= 0`; vacío o `0` se interpreta como `"A consultar"`), `stockControlado` (selector `"Controlar stock"`, booleano), `stock` (entero `>= 0`, requerido solo cuando `stockControlado` está activo), `disponible` (activo/inactivo), `destacado`, `descripcionCorta`, `descripcionLarga` e `imagenUrl` (opcional; permite pegar URL/link de Google Drive o subir una imagen directamente desde la PC vía `RF-18`; si está vacía usa `/placeholder-producto.svg`).
  4. La tabla administrativa distingue claramente productos `Inactivos` (`disponible === false`), `Agotados` (`disponible === true && stockControlado !== false && stock === 0`), `A pedido` (`disponible === true && stockControlado === false`) y `Disponibles` (`disponible === true && stockControlado !== false && stock > 0`), e incluye un control rápido para activar/desactivar un producto sin abrir todo el formulario.
  5. Eliminar un producto solicita confirmación y lo remueve de la persistencia real, actualizando también `data/catalogo.xlsx` (`RF-20`).

#### `RF-10` — Restock individual rápido desde el listado en `/admin`
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder ajustar el stock de cada producto con control de stock directamente desde la tabla de inventario en `/admin` sin entrar al modal completo de edición.
- **Criterios de aceptación:**
  1. Cada fila con `stockControlado !== false` permite restar/sumar de a `1` unidad o ingresar un valor numérico directo para restock rápido.
  2. Las filas con `stockControlado === false` muestran el indicador `"A pedido"` y no requieren stock numérico para mantenerse disponibles.
  3. El sistema impide guardar valores negativos (`stock >= 0`) o no enteros.
  4. Si la petición al servidor falla, la interfaz revierte el valor visual y muestra un mensaje de error claro; si tiene éxito, actualiza `data/catalogo.xlsx` (`RF-20`).

#### `RF-11` — Importación de planilla `.csv` o `.xlsx` para carga masiva y restock
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder cargar un archivo `.csv` o `.xlsx` desde `/admin` para actualizar inventario/datos de productos existentes y dar de alta productos nuevos de forma masiva, soportando planillas multi-hoja por categoría, imágenes embebidas y campos opcionales.
- **Criterios de aceptación:**
  1. Acepta archivos `.csv` (con delimitador `,` o `;` y codificación UTF-8 con o sin BOM) y `.xlsx` (mediante `exceljs`), tanto en formato multi-hoja por categoría como en hoja única genérica (`RF-17`).
  2. Extrae imágenes embebidas en `.xlsx` hacia `data/uploads/` y normaliza URLs web, fórmulas `=IMAGE("url")` y links compartidos de Google Drive (`RF-18`).
  3. Empareja cada fila válida con los productos existentes siguiendo el orden definido en `RF-19`: `id` → `sku` (sin distinguir mayúsculas) → `(nombre + categoría normalizados)`.
  4. Si el producto existe, actualiza sus datos y aplica el modo elegido (`restock` suma `stock` en ítems controlados; `reemplazar` sobreescribe datos y stock). Si no existe, genera automáticamente `id` (`prod-XXXX` según `RF-19`) y lo crea validando `nombre` y `categoria` (tomada de la pestaña en hojas de categoría o de la columna `categoria` en `.csv`/hojas genéricas).
  5. Si la celda `precio` viene vacía o en `0`, guarda `0` (`"A consultar"`). Si la celda `stock` viene vacía (o `stockControlado` indica falso), configura `stockControlado: false` (`A pedido`); si trae un entero `>= 0`, configura `stockControlado: true`.
  6. Al finalizar, devuelve y muestra en pantalla un reporte claro con cantidad de productos creados, actualizados y detalle por número de fila (y pestaña si aplica) de los registros omitidos o con error, y actualiza `data/catalogo.xlsx` (`RF-20`).

#### `RF-12` — Exportación del inventario actual a `.csv` y `.xlsx`
- **Prioridad:** Media
- **Descripción:** El administrador debe poder descargar el inventario actual completo en formato `.csv` o `.xlsx` para respaldo operativo o edición externa y posterior reimportación, así como descargar una plantilla `.xlsx` multi-hoja de ejemplo.
- **Criterios de aceptación:**
  1. El archivo exportado incluye todos los productos persistidos (activos e inactivos) con las columnas estándar del sistema (`id`, `sku`, `nombre`, `categoria`, `subcategoria`, `marca`, `precio`, `stock`, `stockControlado`, `disponible`, `destacado`, `descripcionCorta`, `descripcionLarga`, `imagenUrl`).
  2. La exportación `.xlsx` genera una pestaña por cada categoría y una pestaña `Pedidos` con el historial de pedidos (`RF-17`); además `/admin` permite descargar una plantilla `.xlsx` multi-hoja de ejemplo.
  3. La exportación `.csv` genera un archivo válido compatible con Excel en español (UTF-8 con BOM, separador `;` y escape RFC 4180).
  4. Un archivo exportado por el sistema puede volver a importarse con `RF-11` sin pérdida ni corrupción de datos numéricos, booleanos (`stockControlado`), precios `"A consultar"` ni texto.

---

### 3.5 Panel `/admin` — Gestión de pedidos y stock

#### `RF-13` — Visualización y filtrado de pedidos en `/admin`
- **Prioridad:** Alta
- **Descripción:** El panel `/admin` debe contar con una sección para listar, buscar y revisar los pedidos recibidos desde el catálogo.
- **Criterios de aceptación:**
  1. Muestra código/ID del pedido, fecha/hora, datos del comprador, cantidad de ítems, detalle expandible o modal de productos incluidos (indicando `"A consultar"` cuando `precioUnitario === 0`), total y estado (`Pendiente`, `Confirmado`, `Cancelado`).
  2. Permite filtrar pedidos por estado y buscar por código/ID o nombre del comprador.
  3. Ordena por fecha de creación descendente (más recientes primero).

#### `RF-14` — Confirmación de pedido (`Pendiente` → `Confirmado`) con descuento de stock
- **Prioridad:** Alta
- **Descripción:** Cuando el administrador cambia un pedido de estado `Pendiente` a `Confirmado`, el sistema debe verificar y descontar stock en los productos con stock controlado, omitiendo validación y descuento de existencias en productos sin control de stock (`stockControlado === false`).
- **Criterios de aceptación:**
  1. El servidor valida que el pedido esté actualmente en estado `Pendiente`.
  2. Para cada ítem cuyo producto tenga `stockControlado !== false`, comprueba que el producto exista y tenga `stock >= cantidadPedida`.
  3. Para los ítems cuyo producto tenga `stockControlado === false` (`RF-21`), no exige `stock >= cantidadPedida` ni descuenta unidades del campo `stock` (de modo que nunca queda agotado).
  4. Si todos los ítems con stock controlado tienen existencias suficientes, descuenta `cantidadPedida` solo de ellos, actualiza el estado del pedido a `Confirmado` (registrando marca temporal de confirmación) en una operación consistente y sincroniza `data/catalogo.xlsx` (`RF-20`).
  5. Si al menos un ítem controlado no tiene stock suficiente, **no descuenta stock de ningún ítem**, mantiene el pedido en `Pendiente` y responde con error `409 Conflict` detallando el/los productos con faltante.
  6. En ningún caso el stock resultante de un producto puede quedar por debajo de `0`.

#### `RF-15` — Cancelación de pedido (`Pendiente` → `Cancelado` y `Confirmado` → `Cancelado`)
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder cancelar un pedido pendiente sin afectar el stock, o cancelar un pedido ya confirmado reponiendo las unidades previamente descontadas en productos con stock controlado.
- **Criterios de aceptación:**
  1. Al pasar un pedido de `Pendiente` a `Cancelado`, el pedido cambia de estado sin modificar el stock de ningún producto.
  2. Al pasar un pedido de `Confirmado` a `Cancelado`, el sistema repone automáticamente en el inventario la `cantidadPedida` de cada ítem cuyo producto aún exista y tenga `stockControlado !== false` (sin alterar productos con `stockControlado === false`), y registra el cambio de estado junto con la fecha de cancelación.
  3. No se permite volver a confirmar ni modificar estados de un pedido que ya se encuentra en `Cancelado`.
  4. Toda cancelación actualiza automáticamente el archivo maestro `data/catalogo.xlsx` (`RF-20`).

---

### 3.6 Persistencia local y conector Google Sheets

#### `RF-16` — Capa de repositorio desacoplada (`local` y adaptador `google-sheets`)
- **Prioridad:** Alta
- **Descripción:** El acceso a datos de productos y pedidos debe realizarse a través de una interfaz común de repositorio que seleccione el proveedor según variable de entorno (`local` activo por defecto; `google-sheets` preparado para activarse luego).
- **Criterios de aceptación:**
  1. Existe una interfaz común de repositorio para `productos` y `pedidos` (lectura, guardado, actualización de stock y transiciones de pedido).
  2. Con `DATA_PROVIDER=local` (o sin definir), los datos se leen y escriben en archivos locales del servidor dentro de `data/` (`data/productos.json` y `data/pedidos.json`), manteniendo sincronizado el archivo maestro `data/catalogo.xlsx` (`RF-20`).
  3. Existe un adaptador `google-sheets` que implementa la misma interfaz utilizando Google Sheets API v4 con autenticación mediante cuenta de servicio ejecutada **únicamente en el servidor** (leyendo `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL` y `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` desde `.env.local`), alineado con la estructura multi-hoja por categoría (`RF-17`) y fallando de forma explícita y segura si se activa `DATA_PROVIDER=google-sheets` sin credenciales completas.

---

### 3.7 Ampliaciones de planillas multi-hoja, imágenes, emparejamiento, sincronización y catálogo flexible

#### `RF-17` — Estructura multi-hoja en Excel (`.xlsx`) y Google Sheets
- **Prioridad:** Alta
- **Descripción:** Tanto los archivos `.xlsx` como los libros de Google Sheets deben organizar los productos utilizando una pestaña por cada categoría (ej. `Electrodomésticos`, `Perfumes`, `Ropa`, `Artículos de Limpieza`), manteniendo compatibilidad hacia atrás con planillas de hoja única.
- **Criterios de aceptación:**
  1. Al leer un `.xlsx` o libro de Google Sheets, cada pestaña no reservada se interpreta como una categoría (`categoria`) y las pestañas reservadas (`Pedidos`, `Config`, `Instrucciones`, `Ayuda`, sin distinguir mayúsculas) se ignoran como hojas de productos.
  2. Si un archivo `.xlsx` contiene una única hoja con nombre genérico (`Hoja1`, `Sheet1`, `Productos`, `Inventario`, `Catalogo`, sin distinguir mayúsculas), el importador toma la categoría desde la columna `categoria` de cada fila.
  3. La exportación a `.xlsx` (y la escritura en `data/catalogo.xlsx`) genera una pestaña por cada categoría presente en el inventario (normalizando nombres válidos de pestaña) más una pestaña `Pedidos` con el historial de pedidos.
  4. El panel `/admin` ofrece una opción explícita para descargar una **plantilla `.xlsx` multi-hoja de ejemplo** lista para completar y reimportar.

#### `RF-18` — Manejo integral de imágenes (embebidas en Excel, Google Drive, URLs y subida desde PC)
- **Prioridad:** Alta
- **Descripción:** El sistema debe soportar múltiples orígenes seguros para imágenes de productos: extracción automática de imágenes embebidas en `.xlsx`, links compartidos de Google Drive, fórmulas `=IMAGE("url")`, URLs web y carga directa desde la computadora del administrador.
- **Criterios de aceptación:**
  1. Al importar un `.xlsx` (`RF-11` o sincronización de `RF-20`), el sistema extrae automáticamente las imágenes embebidas en cada hoja asociándolas a la fila correspondiente, valida que el formato sea `.png`, `.jpg`, `.jpeg`, `.webp` o `.svg` y tamaño `<= 5 MB`, las guarda en `data/uploads/` con nombre seguro y asigna `imagenUrl = "/api/imagenes/<nombre>"`.
  2. El endpoint `GET /api/imagenes/[nombre]` sirve los archivos alojados en `data/uploads/` con validación estricta contra *path traversal* (rechazando rutas con `..`, separadores de directorio o nombres fuera de `data/uploads/`) y cabecera de tipo segura.
  3. Al importar planillas o editar productos, se aceptan URLs `http://` o `https://`, fórmulas de planilla con formato `=IMAGE("url")` (extrayendo la URL interna) y enlaces compartidos de Google Drive (`drive.google.com/file/d/...`, `?id=...`) convertidos automáticamente a enlace directo visualizable.
  4. En el formulario de creación/edición de `/admin`, además del campo opcional de URL, existe un control para **subir una imagen directamente desde la PC** mediante `POST /api/imagenes` (protegido por sesión administrativa, validando `.png`/`.jpg`/`.jpeg`/`.webp`/`.svg` y tamaño `<= 5 MB`).

#### `RF-19` — Generación automática de ID (`prod-XXXX`) y emparejamiento inteligente
- **Prioridad:** Alta
- **Descripción:** El sistema debe liberar al usuario de gestionar identificadores manuales asignando códigos `prod-XXXX` automáticamente y evitando duplicados al importar o sincronizar planillas mediante coincidencia jerárquica.
- **Criterios de aceptación:**
  1. Ni el alta manual en `/admin` ni las planillas de importación obligan a completar el campo `id`; todo producto nuevo recibe automáticamente un identificador único con formato `prod-XXXX` correlativo sin colisionar con IDs preexistentes.
  2. En procesos de importación (`RF-11`) y sincronización local (`RF-20`), cada fila válida busca coincidencia contra los productos existentes siguiendo estrictamente este orden de prioridad:
     1) Por `id` exacto (si viene informado);
     2) Por `sku` (sin distinguir mayúsculas ni minúsculas);
     3) Por la dupla `(nombre + categoría)` normalizados (sin distinguir mayúsculas/minúsculas, acentos básicos ni espacios sobrantes).
  3. Solo si ninguna de las tres claves coincide, se crea un producto nuevo con su `id` autogenerado `prod-XXXX`.

#### `RF-20` — Sincronización bidireccional local con archivo maestro `data/catalogo.xlsx`
- **Prioridad:** Alta
- **Descripción:** En modo de repositorio local (`DATA_PROVIDER=local`), el sistema debe mantener un libro maestro `data/catalogo.xlsx` sincronizado automáticamente con el inventario y los pedidos, y permitir al administrador disparar una sincronización manual desde la planilla local hacia la aplicación.
- **Criterios de aceptación:**
  1. Ante cada operación de escritura en `/admin` (alta, edición, cambio de disponibilidad, restock, eliminación, importación) y ante cada transición de estado de pedido (`Confirmado` / `Cancelado`), el servidor regenera/actualiza automáticamente `data/catalogo.xlsx` con una pestaña por categoría y la pestaña `Pedidos`.
  2. El panel `/admin` incluye un botón explícito **"Sincronizar desde Excel local"** que lee `data/catalogo.xlsx`, aplica las reglas de pestañas (`RF-17`), extracción/conversión de imágenes (`RF-18`) y emparejamiento (`RF-19`) para actualizar o crear productos en `data/productos.json` sin alterar los pedidos existentes en `data/pedidos.json`, mostrando un reporte del resultado.
  3. La sincronización desde `data/catalogo.xlsx` convive con la importación manual de archivos `.xlsx` o `.csv` externos desde el modal de importación (`RF-11`).

#### `RF-21` — Precio `"A consultar"`, stock opcional (`stockControlado`) y mensaje natural de WhatsApp
- **Prioridad:** Alta
- **Descripción:** El catálogo debe admitir productos sin precio fijo publicado ni control estricto de inventario, junto con una redacción natural y clara del pedido enviado por WhatsApp.
- **Criterios de aceptación:**
  1. Un producto puede cargarse o importarse con precio vacío o `0`; en `/` y en el detalle/carrito se visualiza `"A consultar"`, y al ordenar por `Menor precio` en `/` los ítems `"A consultar"` se muestran al final del listado.
  2. La entidad producto incorpora `stockControlado?: boolean`. Si en `/admin` se desactiva `"Controlar stock"` o en importación la celda `stock` viene vacía, `stockControlado` se guarda como `false`: el producto se muestra como disponible a pedido (`A pedido`), nunca aparece como `Agotado`, permite agregar hasta `99` unidades por pedido en el carrito y no descuenta ni repone stock al confirmar o cancelar pedidos (`RF-14`, `RF-15`).
  3. El mensaje generado para WhatsApp al confirmar el carrito comienza exactamente con `"¡Hola! Soy [Nombre], me interesaron estos productos:"` e incluye el código `PED-XXXX`, el `SKU` de cada producto (si existe), cantidad y detalle de precio/subtotal (o `"A consultar"` cuando `precioUnitario === 0`), el total calculado sobre ítems con precio y los datos opcionales del comprador.

---

## 4. Requerimientos No Funcionales (`RNF`)

| ID | Categoría | Prioridad | Especificación y Criterios Verificables |
| --- | --- | --- | --- |
| `RNF-01` | **Rendimiento y frescura de datos** | Alta | En entorno local, el renderizado inicial de `/` y las consultas de API (`/api/productos`, `/api/pedidos`) deben responder en `< 500 ms` para catálogos de hasta 500 productos. La página pública no debe usar caché ISR desactualizado cuando opera sobre almacenamiento local (`force-dynamic`), de modo que todo cambio en `/admin` o sincronización local sea visible de inmediato. |
| `RNF-02` | **Escala inicial objetivo** | Media | El sistema debe operar de forma estable en local con hasta `500` productos, `30` categorías simultáneas y `1.000` pedidos almacenados en archivos locales JSON (y su espejo `data/catalogo.xlsx`) sin requerir motor de base de datos externo. |
| `RNF-03` | **Seguridad y privacidad** | Alta | 1) Ninguna clave de administrador, cuenta de servicio de Google ni teléfono real puede guardarse en código fuente o exponerse con prefijo `NEXT_PUBLIC_*` (a excepción del nombre de tienda y número comercial público configurado en `.env.local`).<br>2) Acceso a `/admin` y rutas de escritura (incluyendo `POST /api/imagenes` y sincronización local) protegido por clave en `.env.local` (`ADMIN_PASSWORD`) y cookie de sesión `HttpOnly` firmada.<br>3) Archivos `.env*`, credenciales JSON y la carpeta `data/` (`productos.json`, `pedidos.json`, `catalogo.xlsx`, `uploads/`) deben figurar en `.gitignore`.<br>4) Validación estricta de tipos y saneamiento en todas las rutas `/api/*`: `imagenUrl` solo admite `http://`, `https://` o ruta local segura `/`; `POST /api/imagenes` e importación embebida validan formato `.png`/`.jpg`/`.jpeg`/`.webp`/`.svg` y tamaño `<= 5 MB`; `GET /api/imagenes/[nombre]` valida el nombre para impedir *path traversal*.<br>5) Los logs del servidor no deben volcar datos personales sensibles innecesarios. |
| `RNF-04` | **Integridad de datos, stock y persistencia** | Alta | Las operaciones de escritura sobre archivos en `data/` (`productos.json`, `pedidos.json`, `catalogo.xlsx`) deben serializarse en el servidor (cola/lock en memoria del proceso y escritura atómica vía archivo temporal + renombrado) para evitar corrupción de JSON/XLSX o condiciones de carrera ante dos confirmaciones seguidas. Ninguna transición puede dejar `stock < 0` en productos con `stockControlado !== false`. Precios y totales de pedidos se calculan siempre en el servidor. |
| `RNF-05` | **Mantenibilidad, arquitectura y control de dependencias** | Alta | Código en TypeScript estricto sobre Next.js `16.3.6` (App Router) y React `19.2.8`, separando componentes UI, casos de uso/validaciones (stock, parser numérico/CSV/XLSX, normalización de imágenes, reglas de pedido) y adaptadores de repositorio (`local` vs `google-sheets`).<br>**Regla de dependencias:** el soporte binario `.xlsx` y de imágenes embebidas utiliza `exceljs` (`^4.4.0`, ya aprobado en `package.json`); incorporar cualquier nueva dependencia adicional requiere aprobación explícita antes de modificar `package.json`. Si en el futuro se migra a hosting serverless con sistema de archivos efímero, deberá activarse el adaptador `google-sheets` (o almacenamiento/base externa) en reemplazo de `data/` local. |
| `RNF-06` | **Usabilidad y respuesta ante errores** | Media | Interfaz responsiva (móvil y escritorio) en español claro; los estados de carga, validación de formularios, fallos de red, errores de formato/tamaño de imagen y rechazos por falta de stock deben mostrarse al usuario con mensajes descriptivos sin fallos silenciosos. |
| `RNF-07` | **Diseño visual "Concept Store Editorial"** | Alta | La interfaz pública y el panel `/admin` deben superar la apariencia de plantilla genérica mediante un sistema visual editorial consistente adaptado a tienda multirubro (sin restos de Timelux):<br>1) **Paleta de colores:** fondo piedra claro `#F8F7F4`, tinta principal `#141619`, acento petróleo profundo `#16424B` (estado hover `#0F3138`), acento cálido sutil `#B46927` y bordes finos `#E6E2D8`.<br>2) **Tipografía:** serif editorial (`Fraunces`) para títulos y jerarquía principal combinada con sans limpia (`Plus Jakarta Sans`) para cuerpo, controles y fichas.<br>3) **Hero asimétrico en `/`:** incluye una vitrina visual viva compuesta por hasta `3` productos destacados reales del catálogo (`destacado === true && disponible === true`, con respaldo limpio si hay menos).<br>4) **Tarjetas `4:5` centradas en la foto:** proporción `4:5` protagonizada por la imagen del producto sin ruido visual ni insignias redundantes, mostrando de forma limpia título, categoría, precio (o `"A consultar"`) y estado puntual solo cuando corresponde (`Agotado` / `A pedido`).<br>5) **Coherencia en `/admin`:** login, inventario, formularios/modales y pestaña de pedidos comparten los mismos tokens cromáticos, tipográficos, bordes finos y jerarquía editorial. |

---

## 5. Bugs y Deudas Técnicas de Fase 1 (Resueltos en `rama_agus_desarrollo` `6c98577`)

Los siguientes defectos detectados originalmente en `74e8a6a` fueron corregidos y verificados en `6c98577` (`docs/pruebas.md`, 20/20 casos aprobados); se conservan documentados como trazabilidad de invariantes que no deben romperse en Fase 2:

| ID | Archivo y ubicación original | Problema detectado | Corrección aplicada y vigente |
| --- | --- | --- | --- |
| `BUG-01` | `src/context/CartContext.tsx` | **Condición de carrera en validación de stock:** `resultado` mutado dentro del updater de `setItems`. | Cálculo síncrono antes de `setItems`, validando `disponible === true`, enteros positivos y regla de stock / tope `99` (`RF-06`, `RF-21`). |
| `BUG-02` | `src/context/CartContext.tsx` | **Cantidad `0` y `localStorage` desactualizado:** permitía ítems con cantidad `0` sin reconciliar con servidor. | Eliminación inmediata si `cantidad <= 0` y reconciliación automática contra catálogo real al hidratar y antes de enviar pedido (`RF-06`). |
| `BUG-03` | `src/components/catalog/ModalDetalleProducto.tsx` | **Texto `"¡Quedan 0 disponibles!"`** cuando todo el stock ya estaba en el carrito. | Rama explícita para `stockRestante <= 0` con `stock > 0`, bloqueo si `!disponible` y etiqueta `"Disponible a pedido"` si `stockControlado === false` (`RF-05`). |
| `BUG-04` | `app/page.tsx` y `CatalogoExplorador.tsx` | **No filtraba `disponible === false` y usaba `revalidate = 60` desconectado de `/admin`.** | Filtrado estricto de `disponible === true` y lectura directa `force-dynamic` desde el repositorio persistente (`RF-03`). |
| `BUG-05` | `src/services/productos.ts` (`parsearNumero`) | **Fallo con separadores de miles (`"15.000"` → `15`).** | Normalización de miles/decimales contemplando formatos locales (`15.000` / `15.000,50` / `15000.50`) en `src/lib/planillas.ts`. |
| `BUG-06` | `src/services/productos.ts` (`parsearCsv`) | **Parser CSV limitado a `,` y sin limpieza de BOM UTF-8.** | Limpieza de BOM UTF-8 y autodetección de delimitador (`,` o `;`) respetando comillas RFC 4180 (`RF-11`). |
| `BUG-07` | Varios (`imagenUrl` y fallback) | **Sin validación de `imagenUrl` y fallback inconsistente a foto fija de Unsplash.** | Validación de esquema seguro (`http:`, `https:`, `/`), fallback a `/placeholder-producto.svg`, ampliado en Fase 2 con `data/uploads/`, `/api/imagenes/[nombre]` y Drive (`RF-18`). |
| `BUG-08` | APIs, `/admin` y `src/config/site.ts` | **Persistencia volátil en RAM, campos faltantes en `/admin` y teléfono hardcodeado.** | Repositorio persistente en `data/`, CRUD completo en `/admin`, pedidos persistidos con código `PED-XXXX` y teléfono por env vars; ampliado en Fase 2 con `data/catalogo.xlsx` (`RF-20`) y `stockControlado` (`RF-21`). |

---

## 6. Flujo de Estados del Pedido

El siguiente diagrama representa el ciclo de vida oficial de un pedido y su impacto sobre el inventario y la sincronización local (`data/catalogo.xlsx`):

```mermaid
stateDiagram-v2
    [*] --> Pendiente : Comprador envia carrito (valida disponibilidad y stock controlado o tope 99, no descuenta)
    Pendiente --> Confirmado : Admin confirma en /admin (descuenta stock solo si stockControlado != false y sincroniza catalogo.xlsx)
    Pendiente --> Cancelado : Admin cancela en /admin (sin impacto en stock y sincroniza catalogo.xlsx)
    Confirmado --> Cancelado : Admin cancela pedido confirmado (repone stock si stockControlado != false y sincroniza catalogo.xlsx)
    Confirmado --> [*] : Pedido completado / entregado
    Cancelado --> [*] : Estado final cerrado
```

---

## 7. Definiciones Operativas Confirmadas y Puntos Pendientes del Cliente

Las decisiones operativas planteadas al inicio del proyecto quedaron confirmadas entre Fase 1 y Fase 2 de la siguiente manera:

1. **Protección de `/admin`:** confirmada mediante contraseña única de servidor (`ADMIN_PASSWORD` en `.env.local`) y cookie de sesión `HttpOnly` firmada con HMAC-SHA256 (`RF-08`).
2. **Esquema estándar y planillas multi-hoja:** confirmado el esquema de columnas (`id`, `sku`, `nombre`, `categoria`, `subcategoria`, `marca`, `precio`, `stock`, `stockControlado`, `disponible`, `destacado`, `descripcionCorta`, `descripcionLarga`, `imagenUrl`), exportación `.csv` con BOM UTF-8 y `;`, estructura `.xlsx` multi-hoja por categoría + `Pedidos` (`RF-17`) y compatibilidad con hoja única genérica.
3. **Importación, ID automático y sincronización local:** confirmados el selector de modo (`restock` vs `reemplazar`) en importación externa (`RF-11`), la generación automática de `prod-XXXX` con emparejamiento `id` → `sku` → `nombre + categoría` (`RF-19`) y la sincronización bidireccional con `data/catalogo.xlsx` (`RF-20`).
4. **Dependencia `.xlsx`:** confirmada e instalada `exceljs` (`^4.4.0`) en `package.json`.
5. **Reglas de pedidos y stock opcional:** confirmada la reposición automática en `Confirmado` → `Cancelado` y carácter irreversible de `Cancelado` (`RF-15`), exceptuando descuento/reposición en productos con `stockControlado === false` (`RF-21`).
6. **Datos del comprador y carrito:** confirmado `nombre` obligatorio en carrito, vaciado al registrar el pedido `Pendiente` y generación del mensaje natural de WhatsApp con `PED-XXXX` (`RF-07`, `RF-21`).
7. **Semilla inicial local en `data/`:** confirmada la inicialización automática en desarrollo si `data/` está vacía, manteniendo `data/` (incluyendo `data/catalogo.xlsx` y `data/uploads/`) fuera de Git.

**Pendientes externos dependientes del cliente final (fuera de esta iteración local):**
- Definición del nombre comercial definitivo, número real de WhatsApp y catálogo real inicial del cliente.
- Provisión de planilla real de Google Sheets y credenciales de cuenta de servicio para validar el adaptador `google-sheets` contra `sheets.googleapis.com`.
- Definición futura de descuentos/promociones y entorno de despliegue en producción.
