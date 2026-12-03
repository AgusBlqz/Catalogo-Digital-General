# Documento de Requerimientos — Catálogo Digital General

**Proyecto:** Catálogo Web General Multirubro  
**Rama base analizada:** `rama_agus_desarrollo` (commit `74e8a6a`)  
**Stack técnico verificado (`package.json`):** Next.js `16.3.6` (App Router), React `19.2.8`, TypeScript `^5`, Tailwind CSS `^4`, `lucide-react` `^1.48.0`.  
**Estado del documento:** Borrador formal listo para validación de supuestos con Agustín antes de pasar a implementación.

---

## 1. Contexto, Entendimiento y Restricciones

### 1.1 Resumen de entendimiento
Se desarrolla una aplicación web de catálogo digital genérico y multirubro, tomada originalmente de la plantilla `timelux-landing`, para permitir a un comercio exhibir sus productos agrupados por categorías, controlar disponibilidad y stock en tiempo real desde un panel administrativo (`/admin`), recibir pedidos de compradores a través de WhatsApp y gestionar el ciclo de confirmación/cancelación de esos pedidos impactando en el inventario.

El código actual en `rama_agus_desarrollo` ya cuenta con una maqueta funcional del catálogo público (`app/page.tsx`, `src/components/catalog/**`), un carrito en `localStorage` (`src/context/CartContext.tsx`, `src/components/cart/CarritoDrawer.tsx`), un panel CRUD inicial (`app/admin/page.tsx`) y rutas API iniciales (`app/api/productos/route.ts`, `app/api/pedidos/route.ts`), pero presenta desconexión entre el panel admin y el catálogo público, persistencia volátil en memoria RAM, restos visuales de la marca anterior, un teléfono de fallback hardcodeado y errores puntuales en el manejo de stock, carrito y lectura de planillas.

### 1.2 Restricciones actuales
- **Entorno de trabajo local:** el sistema se desarrolla y valida únicamente en entorno local (`http://localhost:3000`); todavía no está definido el hosting de producción.
- **Sin datos comerciales definitivos del cliente:** aún no se cuenta con el nombre comercial final, el teléfono real de WhatsApp del negocio ni su planilla real de Google Sheets o Excel. Toda prueba y configuración inicial debe usar variables de entorno (`.env.local`) y valores ficticios de ejemplo.
- **Privacidad y control de dependencias:** no deben versionarse credenciales, teléfonos reales ni archivos operativos con datos reales; cualquier nueva dependencia externa (por ejemplo para leer/escribir `.xlsx`) requiere aprobación explícita previa antes de instalarse.

### 1.3 Actores del sistema
| Actor | Rol | Capacidades principales |
| --- | --- | --- |
| **Comprador** | Usuario visitante del catálogo público (`/`) sin registro ni inicio de sesión | Explorar productos activos, filtrar por categoría/rubro y disponibilidad, buscar, ordenar, ver detalle, armar pedido en el carrito respetando el stock vigente, enviar pedido registrado como `Pendiente` y abrir WhatsApp con el código y detalle del pedido. |
| **Administrador / Dueño** | Operador autorizado del panel `/admin` | Gestionar productos (alta, edición, activación/desactivación, eliminación), elegir o crear categorías, realizar restock individual o masivo (`.csv` / `.xlsx`), exportar inventario (`.csv` / `.xlsx`) y gestionar pedidos (`Pendiente`, `Confirmado`, `Cancelado`). |

### 1.4 Alcance y No-objetivos (Fuera de alcance actual)
**Dentro del alcance de esta etapa:**
1. Limpieza integral de marca previa (`timelux-landing`), reemplazo por identidad multirubro genérica configurable y traslado del teléfono de WhatsApp a variables de entorno.
2. Catálogo público conectado a persistencia real, con filtros por categoría, búsqueda, ordenamiento y ocultamiento de productos inactivos (`disponible === false`).
3. Panel `/admin` con CRUD real de productos/categorías, restock individual, importación y exportación (`.csv` / `.xlsx`) y gestión de pedidos.
4. Ciclo completo de pedido: carrito validado contra catálogo real → creación de pedido local en estado `Pendiente` + envío por WhatsApp con código/ID → confirmación/cancelación en `/admin` con descuento y reposición de stock.
5. Capa de repositorio desacoplada con implementación `local` activa por defecto y adaptador `google-sheets` (Google Sheets API v4 en servidor) preparado para activarse mediante `.env.local`.
6. Corrección explícita de los bugs detectados en `rama_agus_desarrollo`.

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
| `DEC-03` | **Pedidos `Pendiente` + descuento de stock al confirmar** | Registrar cada envío del comprador como pedido `Pendiente` con código único sin descontar stock aún, derivar a WhatsApp y descontar existencias únicamente cuando el dueño pasa el pedido a `Confirmado` en `/admin`. |
| `DEC-04` | **Persistencia local + Restock CSV/XLSX + Adaptador Google Sheets API v4** | Trabajar en `data/` local mientras no exista la planilla del cliente, habilitar restock individual, importación/exportación `.csv` y `.xlsx`, y abstraer la persistencia tras una interfaz común para conectar Google Sheets API v4 con cuenta de servicio en servidor por variables de entorno. |
| `DEC-05` | **Exclusiones iniciales de alcance** | Postergar descuentos, cupones, promociones, pagos online, emails y despliegue productivo hasta contar con definiciones del cliente final. |

---

## 3. Requerimientos Funcionales (`RF`)

### 3.1 Identidad, configuración y limpieza de marca

#### `RF-01` — Limpieza de marca residual e identidad configurable
- **Prioridad:** Alta
- **Descripción:** El sistema debe presentarse como un catálogo digital multirubro genérico configurable por variables de entorno (nombre de tienda, subtítulo, descripción y moneda), sin referencias visuales ni archivos de la marca anterior (`Timelux`).
- **Criterios de aceptación:**
  1. Previa aprobación explícita de borrado, no deben quedar en `public/` los archivos residuales de la marca anterior (`hero-perfumeria.jpg`, `isotipo-timelux-blanco.png`, `logo-sinFondo.png`, `logo-timelux-blanco.png`, `logo.png`, `placeholder-perfume.svg`, `Timelux.png`, `TimeluxBlanco-sinFondo.png`, `Timelux_Blanco-sinFondo.png`).
  2. Debe existir una imagen de respaldo genérica local (por ejemplo `public/placeholder-producto.svg`) usada por defecto cuando un producto no tenga imagen o falle su carga.
  3. Debe existir un archivo `.env.example` versionado con claves de ejemplo y valores ficticios para desarrollo local.

#### `RF-02` — Configuración de WhatsApp sin número real hardcodeado
- **Prioridad:** Alta
- **Descripción:** El número destinatario de WhatsApp debe leerse exclusivamente desde variables de entorno (`.env.local`), eliminando el teléfono de respaldo hardcodeado actualmente en `src/config/site.ts`.
- **Criterios de aceptación:**
  1. `src/config/site.ts` no debe contener ningún número telefónico fijo real ni ficticio usable como fallback silencioso para producción.
  2. En desarrollo local, `.env.local` utiliza un número ficticio (por ejemplo `5490000000000`).
  3. Si la variable de WhatsApp está vacía o sin configurar, el sistema no genera enlaces `wa.me/` vacíos y muestra un aviso controlado indicando que falta configurar el número de contacto.

---

### 3.2 Catálogo público

#### `RF-03` — Catálogo público sincronizado con persistencia real
- **Prioridad:** Alta
- **Descripción:** La vista pública (`app/page.tsx`) debe obtener los productos desde la capa de repositorio activa (local por defecto) y mostrar únicamente los productos habilitados para la venta (`disponible === true`).
- **Criterios de aceptación:**
  1. Cualquier creación, modificación, cambio de stock, cambio de estado `disponible` o eliminación realizada en `/admin` se refleja de inmediato al recargar `/` o consultar la API pública.
  2. Ningún producto con `disponible === false` aparece en la grilla pública, en el buscador ni en el conteo de categorías.
  3. Los productos con `disponible === true` y `stock === 0` se muestran marcados como `Agotado` e impiden agregar unidades al carrito.

#### `RF-04` — Filtrado por categoría, búsqueda y ordenamiento
- **Prioridad:** Alta
- **Descripción:** El comprador debe poder explorar el catálogo filtrando por categoría/rubro, filtrando solo productos con stock, buscando por texto libre y ordenando resultados.
- **Criterios de aceptación:**
  1. El selector de categorías se genera dinámicamente a partir de las categorías existentes entre productos con `disponible === true` e incluye la opción `Todas` con su conteo real.
  2. El buscador filtra de manera insensible a mayúsculas/acentos básicos por `nombre`, `categoria`, `subcategoria`, `marca`, `descripcionCorta` y `sku`.
  3. El ordenamiento soporta al menos: `Destacados`, `Menor precio`, `Mayor precio` y `Nombre (A–Z)`.
  4. Si la combinación de filtros no arroja resultados, se muestra un estado vacío con botón para restablecer filtros.

#### `RF-05` — Detalle de producto e indicadores consistentes de stock
- **Prioridad:** Alta
- **Descripción:** Al abrir el modal de detalle de un producto, el comprador visualiza toda la ficha del artículo y puede elegir cantidad dentro del margen restante respecto al carrito, o consultar por ese producto vía WhatsApp.
- **Criterios de aceptación:**
  1. El modal muestra nombre, categoría, subcategoría (si aplica), marca (si aplica), SKU (si aplica), precio unitario, descripción completa/corta e imagen con respaldo local si falla la carga.
  2. Cuando `stockRestante` (stock del producto menos cantidad ya en el carrito) es `0` pero el producto tiene stock `> 0`, el indicador informa que el usuario ya alcanzó el máximo disponible en su carrito y **nunca** muestra textos erróneos como `"¡Quedan 0 disponibles!"`.
  3. El selector de cantidad bloquea valores menores a `1` o mayores a `stockRestante`.

---

### 3.3 Carrito y generación de pedidos

#### `RF-06` — Carrito de compras con validación de stock y reconciliación
- **Prioridad:** Alta
- **Descripción:** El comprador puede agregar productos al carrito desde tarjetas o modal, modificar cantidades y eliminar artículos, manteniendo coherencia permanente entre `localStorage` y el inventario real del servidor.
- **Criterios de aceptación:**
  1. No se puede agregar ni incrementar un artículo por encima de su `stock` real, ni agregar artículos con `stock <= 0` o `disponible === false`.
  2. Ningún ítem permanece en el carrito con `cantidad <= 0`; reducir la cantidad a `0` elimina el ítem del carrito.
  3. Al iniciar la aplicación en el navegador (hidratación desde `localStorage`) y al confirmar un pedido, el carrito se reconcilia con los datos reales vigentes en el servidor: actualiza precio/nombre si cambiaron, ajusta la cantidad si el stock disminuyó y retira o notifica ítems agotados, desactivados o eliminados.

#### `RF-07` — Registro de pedido en estado `Pendiente` y apertura de WhatsApp
- **Prioridad:** Alta
- **Descripción:** Al finalizar la compra desde el carrito, el sistema debe registrar primero el pedido en el servidor en estado `Pendiente` (sin descontar stock) y luego abrir WhatsApp con el mensaje estructurado incluyendo el código/ID del pedido generado.
- **Criterios de aceptación:**
  1. Antes de crear el pedido, el servidor valida que el carrito no esté vacío, que todos los productos existan, estén con `disponible === true` y tengan `stock >= cantidad`, y recalcula subtotales y total usando los precios vigentes en el repositorio (nunca confiando en precios enviados por el cliente).
  2. Si algún ítem no cumple la validación (por cambio de stock o desactivación), el endpoint devuelve error `409 Conflict` (o `400`) con el detalle de los productos afectados y no crea el pedido.
  3. Si la validación es exitosa, el servidor persiste el pedido con: `id`/código único legible (por ejemplo `PED-0001` o código único con fecha/secuencia), `fechaCreacion`, `estado: "Pendiente"`, lista de ítems congelados (`productoId`, `sku`, `nombre`, `precioUnitario`, `cantidad`, `subtotal`), `total` y datos del comprador (`nombre`, `direccion`, `observaciones`, validando al menos nombre no vacío o según regla confirmada).
  4. Al crear el pedido **no se descuenta stock** del inventario.
  5. Con el código/ID retornado por el servidor, el cliente construye el enlace `https://wa.me/<numero>?text=...` incluyendo el código del pedido, detalle de productos, cantidades, total y datos del cliente, y ofrece también acceso directo en pantalla por si el navegador bloquea la apertura automática de la pestaña.

---

### 3.4 Panel `/admin` — Productos, categorías y restock

#### `RF-08` — Protección de acceso al panel `/admin` y endpoints administrativos
- **Prioridad:** Alta
- **Descripción:** El acceso a la interfaz de gestión en `/admin` y a las operaciones de escritura de productos, importación/exportación y gestión de pedidos debe requerir autenticación administrativa simple configurada en el servidor.
- **Criterios de aceptación:**
  1. Si el usuario no está autenticado como administrador, `/admin` solicita la clave de acceso configurada en `.env.local` (supuesto a confirmar) antes de mostrar datos operativos o acciones de escritura.
  2. Las rutas API administrativas (`/api/productos` para mutaciones, `/api/pedidos` para listado y cambio de estado, e importación/exportación) rechazan con `401 Unauthorized` cualquier petición sin sesión administrativa válida.
  3. El endpoint público de creación de pedido (`POST /api/pedidos`) y la lectura pública de catálogo activo permanecen accesibles al `Comprador` sin autenticación.

#### `RF-09` — CRUD completo de productos y creación/selección de categorías
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder crear, editar, activar/desactivar (`disponible`) y eliminar productos desde `/admin`, seleccionando una categoría existente o creando una nueva en el momento.
- **Criterios de aceptación:**
  1. El formulario de alta/edición permite elegir una categoría existente de una lista desplegable o ingresar el nombre de una categoría nueva (normalizando espacios sobrantes).
  2. Permite editar: `nombre` (obligatorio), `categoria` (obligatoria), `subcategoria`, `marca`, `sku`, `precio` (`>= 0`), `stock` (entero `>= 0`), `disponible` (activo/inactivo), `destacado`, `descripcionCorta`, `descripcionLarga` e `imagenUrl` (opcional; si está vacía usa placeholder genérico local).
  3. La tabla administrativa distingue claramente productos `Inactivos` (`disponible === false`), `Agotados` (`disponible === true && stock === 0`) y `Disponibles` (`disponible === true && stock > 0`), e incluye un control rápido para activar/desactivar un producto sin abrir todo el formulario.
  4. Eliminar un producto solicita confirmación y lo remueve de la persistencia real.

#### `RF-10` — Restock individual rápido desde el listado en `/admin`
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder ajustar el stock de cada producto directamente desde la tabla de inventario en `/admin` sin entrar al modal completo de edición.
- **Criterios de aceptación:**
  1. Cada fila permite restar/sumar de a `1` unidad o ingresar un valor numérico directo para restock rápido.
  2. El sistema impide guardar valores negativos (`stock >= 0`) o no enteros.
  3. Si la petición al servidor falla, la interfaz revierte el valor visual y muestra un mensaje de error claro (sin dejar un cambio falso en pantalla).

#### `RF-11` — Importación de planilla `.csv` o `.xlsx` para carga masiva y restock
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder cargar un archivo `.csv` o `.xlsx` desde `/admin` para actualizar inventario/datos de productos existentes y dar de alta productos nuevos de forma masiva.
- **Criterios de aceptación:**
  1. Acepta archivos `.csv` (con delimitador `,` o `;` y codificación UTF-8 con o sin BOM) y `.xlsx` (ver nota sobre dependencia en `RNF-05` y Supuestos).
  2. Empareja cada fila válida con los productos existentes utilizando `sku` (prioritario si está presente) o `id`.
  3. Si el producto existe, actualiza sus datos/stock según la regla confirmada en Supuestos (`reemplazar` vs `sumar` stock). Si no existe, lo crea validando campos obligatorios (`nombre`, `categoria`, `precio >= 0`, `stock >= 0`) y `imagenUrl` válida.
  4. Al finalizar, devuelve y muestra en pantalla un reporte claro con cantidad de productos creados, cantidad actualizada y detalle por número de fila de los registros omitidos o con error (sin abortar todo el archivo por una fila mal formada si corresponde validar fila a fila, salvo cabecera inválida).

#### `RF-12` — Exportación del inventario actual a `.csv` y `.xlsx`
- **Prioridad:** Media
- **Descripción:** El administrador debe poder descargar el inventario actual completo en formato `.csv` o `.xlsx` para respaldo operativo o edición externa y posterior reimportación.
- **Criterios de aceptación:**
  1. El archivo exportado incluye todos los productos persistidos (activos e inactivos) con las columnas estándar del sistema (`id`, `sku`, `nombre`, `categoria`, `subcategoria`, `marca`, `precio`, `stock`, `disponible`, `destacado`, `descripcionCorta`, `descripcionLarga`, `imagenUrl`).
  2. La exportación `.csv` genera un archivo válido compatible con Excel (UTF-8 con BOM y escape RFC 4180).
  3. Un archivo exportado por el sistema puede volver a importarse con `RF-11` sin pérdida ni corrupción de datos numéricos o texto.

---

### 3.5 Panel `/admin` — Gestión de pedidos y stock

#### `RF-13` — Visualización y filtrado de pedidos en `/admin`
- **Prioridad:** Alta
- **Descripción:** El panel `/admin` debe contar con una sección para listar, buscar y revisar los pedidos recibidos desde el catálogo.
- **Criterios de aceptación:**
  1. Muestra código/ID del pedido, fecha/hora, datos del comprador, cantidad de ítems, detalle expandible o modal de productos incluidos, total y estado (`Pendiente`, `Confirmado`, `Cancelado`).
  2. Permite filtrar pedidos por estado y buscar por código/ID o nombre del comprador.
  3. Ordena por fecha de creación descendente (más recientes primero).

#### `RF-14` — Confirmación de pedido (`Pendiente` → `Confirmado`) con descuento de stock
- **Prioridad:** Alta
- **Descripción:** Cuando el administrador cambia un pedido de estado `Pendiente` a `Confirmado`, el sistema debe verificar el stock actual de todos los artículos incluidos y descontar automáticamente las unidades correspondientes.
- **Criterios de aceptación:**
  1. El servidor valida que el pedido esté actualmente en estado `Pendiente`.
  2. Comprueba que cada producto del pedido exista y tenga `stock >= cantidadPedida`.
  3. Si todos los ítems tienen stock suficiente, descuenta `cantidadPedida` de cada producto y actualiza el estado del pedido a `Confirmado` (registrando marca temporal de confirmación) en una operación consistente.
  4. Si al menos un ítem no tiene stock suficiente, **no descuenta stock de ningún ítem**, mantiene el pedido en `Pendiente` y responde con error `409 Conflict` detallando el/los productos con faltante.
  5. En ningún caso el stock resultante de un producto puede quedar por debajo de `0`.

#### `RF-15` — Cancelación de pedido (`Pendiente` → `Cancelado` y `Confirmado` → `Cancelado`)
- **Prioridad:** Alta
- **Descripción:** El administrador debe poder cancelar un pedido pendiente sin afectar el stock, o cancelar un pedido ya confirmado reponiendo las unidades previamente descontadas.
- **Criterios de aceptación:**
  1. Al pasar un pedido de `Pendiente` a `Cancelado`, el pedido cambia de estado sin modificar el stock de ningún producto.
  2. Al pasar un pedido de `Confirmado` a `Cancelado`, el sistema repone automáticamente en el inventario la `cantidadPedida` de cada ítem (si el producto aún existe) y registra el cambio de estado junto con la fecha de cancelación. *(Regla listada también en la sección de Supuestos para confirmación explícita de Agustín).*
  3. No se permite volver a confirmar ni modificar estados de un pedido que ya se encuentra en `Cancelado`.

---

### 3.6 Persistencia local y conector Google Sheets

#### `RF-16` — Capa de repositorio desacoplada (`local` y adaptador `google-sheets`)
- **Prioridad:** Alta
- **Descripción:** El acceso a datos de productos y pedidos debe realizarse a través de una interfaz común de repositorio que seleccione el proveedor según variable de entorno (`local` activo por defecto; `google-sheets` preparado para activarse luego).
- **Criterios de aceptación:**
  1. Existe una interfaz común de repositorio para `productos` y `pedidos` (lectura, guardado, actualización de stock y transiciones de pedido).
  2. Con `DATA_PROVIDER=local` (o sin definir), los datos se leen y escriben en archivos locales del servidor dentro de `data/` (por ejemplo `data/productos.json` y `data/pedidos.json`).
  3. Existe un adaptador `google-sheets` que implementa la misma interfaz utilizando Google Sheets API v4 con autenticación mediante cuenta de servicio ejecutada **únicamente en el servidor** (leyendo `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL` y `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` desde `.env.local`), fallando de forma explícita y segura si se activa `DATA_PROVIDER=google-sheets` sin credenciales completas.

---

## 4. Requerimientos No Funcionales (`RNF`)

| ID | Categoría | Prioridad | Especificación y Criterios Verificables |
| --- | --- | --- | --- |
| `RNF-01` | **Rendimiento y frescura de datos** | Alta | En entorno local, el renderizado inicial de `/` y las consultas de API (`/api/productos`, `/api/pedidos`) deben responder en `< 500 ms` para catálogos de hasta 500 productos. La página pública no debe usar caché ISR desactualizado (`revalidate = 60` actual en `app/page.tsx`) cuando opera sobre almacenamiento local, de modo que todo cambio en `/admin` sea visible de inmediato. |
| `RNF-02` | **Escala inicial objetivo** | Media | El sistema debe operar de forma estable en local con hasta `500` productos, `30` categorías simultáneas y `1.000` pedidos almacenados en archivos locales JSON sin requerir motor de base de datos externo. |
| `RNF-03` | **Seguridad y privacidad** | Alta | 1) Ninguna clave de administrador, cuenta de servicio de Google ni teléfono real puede guardarse en código fuente o exponerse con prefijo `NEXT_PUBLIC_*` (a excepción del nombre de tienda y número comercial público configurado en `.env.local`).<br>2) Acceso a `/admin` y rutas de escritura protegido por clave simple en `.env.local` (**supuesto a confirmar con Agustín**).<br>3) Archivos `.env*`, credenciales JSON y `data/` con datos de trabajo deben figurar en `.gitignore`.<br>4) Validación estricta de tipos y saneamiento de entradas en todas las rutas `/api/*`, incluyendo verificación de URL segura en `imagenUrl` (solo `http://`, `https://` o ruta relativa `/`) para evitar `javascript:` o errores de renderizado.<br>5) Los logs del servidor no deben volcar datos personales sensibles innecesarios. |
| `RNF-04` | **Integridad de datos, stock y persistencia** | Alta | Las operaciones de escritura sobre archivos en `data/` (alta/edición/restock de productos, importación masiva, creación y transición de pedidos) deben serializarse en el servidor (cola/lock en memoria del proceso y escritura atómica vía archivo temporal + renombrado) para evitar corrupción del JSON o condiciones de carrera ante dos confirmaciones seguidas. Ninguna transición puede dejar `stock < 0`. Precios y totales de pedidos se calculan siempre en el servidor. |
| `RNF-05` | **Mantenibilidad, arquitectura y control de dependencias** | Alta | Código en TypeScript estricto sobre Next.js `16.3.6` (App Router) y React `19.2.8`, separando componentes UI, casos de uso/validaciones (stock, parser numérico/CSV, reglas de pedido) y adaptadores de repositorio (`local` vs `google-sheets`).<br>**Regla de dependencias:** para soportar `.xlsx` nativo en Node será necesario evaluar e instalar una librería dedicada (ej. `exceljs` o `xlsx`); su incorporación queda supeditada a aprobación explícita de Agustín antes de modificar `package.json`. Además, si en el futuro se migra a hosting serverless con sistema de archivos efímero, deberá activarse el adaptador `google-sheets` (o base externa) en reemplazo de `data/` local. |
| `RNF-06` | **Usabilidad y respuesta ante errores** | Media | Interfaz responsiva (móvil y escritorio) en español claro; los estados de carga, validación de formularios, fallos de red y rechazos por falta de stock deben mostrarse al usuario con mensajes descriptivos sin fallos silenciosos. |

---

## 5. Bugs y Deudas Técnicas Detectadas en `rama_agus_desarrollo` (`74e8a6a`) a Corregir

Los siguientes defectos fueron verificados directamente sobre el código fuente actual de `rama_agus_desarrollo` y forman parte obligatoria de las correcciones de implementación:

| ID | Archivo y ubicación verificada | Problema detectado | Corrección requerida |
| --- | --- | --- | --- |
| `BUG-01` | `src/context/CartContext.tsx` (`agregarProducto`, líneas 60–99) | **Condición de carrera en validación de stock:** `resultado` se declara fuera del callback `setItems((prevItems) => ...)` y se reasigna dentro del updater funcional. En React 19 (batching / StrictMode), la comprobación `if (resultado.exito)` y el `return resultado` pueden ejecutarse antes de que corra el updater, devolviendo éxito falso o abriendo el carrito cuando se excede el stock. Tampoco valida `producto.disponible` ni enteros positivos. | Calcular la disponibilidad y nueva cantidad de manera síncrona contra el estado actual conocido antes de invocar `setItems`, validando `producto.disponible === true`, `Number.isInteger(cantidad)` y `cantidad > 0`. |
| `BUG-02` | `src/context/CartContext.tsx` (`actualizarCantidad` y `localStorage`, líneas 31–54 y 101–117) | **Cantidad `0` en `actualizarCantidad` y carrito desactualizado en `localStorage`:** si un producto guardado en `localStorage` quedó con `stock === 0` y se llama a `actualizarCantidad(id, 1)`, `Math.min(1, 0)` almacena `cantidad: 0` en el carrito. Además, los productos guardados en `catalogo_carrito_v1` nunca se reconcilian con precios, stock ni disponibilidad reales del servidor. | Impedir almacenar ítems con `cantidad <= 0` (eliminar si `cantidad <= 0` o `maxStock <= 0`), exigir enteros positivos y reconciliar automáticamente los ítems de `localStorage` contra el catálogo real al cargar y antes de enviar un pedido. |
| `BUG-03` | `src/components/catalog/ModalDetalleProducto.tsx` (líneas 125–137) | **Texto `"¡Quedan 0 disponibles!"`:** al verificar `producto.stock <= 0 ? ... : stockRestante <= 3 ? "¡Quedan ${stockRestante} disponibles!"`, cuando el producto tiene stock `> 0` pero el comprador ya agregó todas las unidades al carrito (`stockRestante === 0`), el modal muestra el aviso `"¡Quedan 0 disponibles!"` en lugar de informar que alcanzó el límite. Tampoco contempla `!producto.disponible`. | Agregar rama explícita para `stockRestante <= 0` (con `producto.stock > 0`) mostrando `"Ya tenés todo el stock en tu pedido"` y bloquear compra si `!producto.disponible`. |
| `BUG-04` | `app/page.tsx` (líneas 8 y 11) y `src/components/catalog/CatalogoExplorador.tsx` (líneas 43–87) | **No filtra `disponible === false` y usa caché de 60s desconectado de `/admin`:** ningún componente del catálogo público descarta productos con `disponible === false`, y `app/page.tsx` lee `src/services/productos.ts` ignorando `app/api/productos/route.ts` con `export const revalidate = 60`. | Filtrar `disponible === true` en el catálogo público y conectar la página principal con el repositorio persistente sin retraso de caché en modo local. |
| `BUG-05` | `src/services/productos.ts` (`parsearNumero`, líneas 13–25) | **Fallo con separadores de miles (`"15.000"`):** si un precio llega como `"15.000"` (solo puntos, sin coma decimal), `parsearNumero` lo deja como `"15.000"` y lo interpreta como `15` en lugar de `15000`; si llega `"1.250.000"`, `Number` retorna `NaN` y cae a `0`. Lo mismo ocurre con comas como separador de miles sin decimales (`"15,000"` → `15`). | Normalizar separadores de miles vs decimales contemplando el formato local (`15.000` / `15.000,50` / `15000.50`) y validar con casos de prueba unitarios. |
| `BUG-06` | `src/services/productos.ts` (`parsearCsv`, líneas 28–74) | **Parser CSV limitado a `,` y sin limpieza de BOM UTF-8:** falla al importar archivos CSV exportados desde Excel en español que utilizan punto y coma (`;`) como separador o incluyen marca BOM (`\uFEFF`) en la primera columna. | Remover BOM UTF-8 inicial y autodetectar delimitador (`,` o `;`) respetando campos entrecomillados RFC 4180. |
| `BUG-07` | `src/services/productos.ts` (línea 111), `app/admin/page.tsx` (línea 65), `app/api/productos/route.ts` (línea 63), `next.config.ts` | **Sin validación de `imagenUrl` y fallback inconsistente:** acepta cadenas no válidas o esquemas peligrosos en `imagenUrl`, usa como fallback una foto fija de smartwatch en Unsplash y carece de manejo uniforme `onError` en `<Image>` de carrito/admin/modal. | Validar `imagenUrl` en formulario, API e importación (aceptando solo `http:`, `https:` válidos o rutas `/` locales) y estandarizar el respaldo a `/placeholder-producto.svg`. |
| `BUG-08` | `app/api/productos/route.ts`, `app/api/pedidos/route.ts`, `app/admin/page.tsx`, `src/config/site.ts` | **Persistencia volátil, falta de campos en `/admin` y teléfono hardcodeado:** `productosMemoria` vive solo en RAM; `POST /api/pedidos` solo hace `console.log` y webhook opcional sin persistir ni devolver ID; `app/admin/page.tsx` no permite editar `disponible`, `subcategoria` ni `sku`; y `src/config/site.ts` (línea 23) posee un teléfono fallback hardcodeado. | Implementar repositorio persistente en `data/`, habilitar edición completa en `/admin`, persistir pedidos con estados y código único, y eliminar el teléfono hardcodeado de `src/config/site.ts`. |

---

## 6. Flujo de Estados del Pedido

El siguiente diagrama representa el ciclo de vida oficial de un pedido y su impacto sobre el inventario:

```mermaid
stateDiagram-v2
    [*] --> Pendiente : Comprador envia carrito (valida stock actual, no descuenta)
    Pendiente --> Confirmado : Admin confirma en /admin (valida stock suficiente y descuenta)
    Pendiente --> Cancelado : Admin cancela en /admin (sin impacto en stock)
    Confirmado --> Cancelado : Admin cancela pedido confirmado (repone stock descontado)
    Confirmado --> [*] : Pedido completado / entregado
    Cancelado --> [*] : Estado final cerrado
```

---

## 7. Supuestos Propuestos para Confirmar con Agustín

Antes de iniciar la implementación de código, se solicita confirmar o ajustar los siguientes supuestos operativos y técnicos:

1. **Protección de `/admin` con clave simple en `.env.local`:**
   - *Propuesta:* proteger `/admin` y las APIs administrativas (mutación de productos, importación/exportación y gestión de pedidos) con una contraseña única configurada en variable de entorno de servidor (por ejemplo `ADMIN_PASSWORD`) y cookie de sesión `HttpOnly` firmada.
   - *A confirmar:* ¿confirmás este mecanismo simple para desarrollo y entrega inicial (sin usuarios múltiples)?
2. **Esquema estándar de columnas para importar/exportar `.csv` y `.xlsx`:**
   - *Propuesta:* utilizar las columnas `id`, `sku`, `nombre`, `categoria`, `subcategoria`, `marca`, `precio`, `stock`, `disponible`, `destacado`, `descripcionCorta`, `descripcionLarga`, `imagenUrl` (aceptando encabezados sin distinción de mayúsculas y sinónimos simples como `rubro`, `cantidad`, `valor` al importar). Al exportar `.csv`, generar UTF-8 con BOM y separador `;` para apertura directa en Excel en español.
   - *A confirmar:* ¿este listado de columnas y formato CSV (`;`) coincide con cómo esperan trabajar vos y el cliente?
3. **Comportamiento ante `sku` o `id` existente al importar planilla (`.csv` / `.xlsx`):**
   - *Propuesta:* en el importador de `/admin`, ofrecer explícitamente un selector de modo antes de procesar el archivo:
     - **Modo Restock (sumar):** suma la columna `stock` de la planilla al stock actual del producto existente.
     - **Modo Inventario completo (reemplazar):** reemplaza el `stock` (y datos editados) por el valor exacto de la planilla.
     *(Si se prefiere un único comportamiento fijo sin selector, especificar cuál usar por defecto).*
   - *A confirmar:* ¿preferís el selector de modo o un único comportamiento fijo (sumar vs reemplazar)?
4. **Instalación de librería para soporte `.xlsx`:**
   - *Propuesta:* `package.json` actualmente no incluye ninguna librería para parsear ni generar `.xlsx` binarios. Cuando comience la etapa de programación, será necesario aprobar explícitamente la instalación de una dependencia Node (por ejemplo `exceljs` o `xlsx`) antes de ejecutar `npm install`, o bien limitar la primera iteración a `.csv` hasta confirmar la librería.
   - *A confirmar:* ¿autorizás evaluar/instalar una librería `.xlsx` al momento de implementar `RF-11` y `RF-12`?
5. **Cancelación de un pedido ya `Confirmado` (`Confirmado` → `Cancelado`):**
   - *Propuesta:* permitir pasar un pedido de `Confirmado` a `Cancelado` desde `/admin` reponiendo automáticamente las unidades al stock del inventario, y considerar `Cancelado` como estado terminal irreversible (si el cliente vuelve a comprar, crea un nuevo pedido).
   - *A confirmar:* ¿confirmás la reposición automática de stock y que `Cancelado` sea irreversible?
6. **Datos del comprador y estado del carrito al enviar por WhatsApp:**
   - *Propuesta:* en el formulario del carrito (`CarritoDrawer`), mantener `nombre` como campo obligatorio mínimo para identificar el pedido en `/admin` (manteniendo dirección y notas opcionales), vaciar el carrito automáticamente una vez confirmado el registro `Pendiente` en servidor y mostrar un modal/aviso breve con el código del pedido y botón de respaldo para abrir WhatsApp.
   - *A confirmar:* ¿el nombre del cliente debe ser obligatorio o siguen siendo todos los campos opcionales? ¿Se vacía el carrito al enviar?
7. **Semilla inicial local en `data/`:**
   - *Propuesta:* cuando la carpeta local `data/` no exista o esté vacía al iniciar en desarrollo, crear automáticamente `data/productos.json` inicializado con los productos ficticios de ejemplo (`src/data/productos-ejemplo.ts`) y `data/pedidos.json` vacío (`[]`), manteniendo `data/` ignorado en Git para no versionar datos de pruebas u operación real.
   - *A confirmar:* ¿estás de acuerdo con esta inicialización automática en local?
