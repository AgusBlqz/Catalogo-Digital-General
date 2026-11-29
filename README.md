# Catálogo Digital General

Sistema de catálogo web interactivo y multirubro, diseñado para cargar artículos a la venta, gestionar stock en tiempo real y coordinar pedidos directamente por WhatsApp.

---

## Características Principales

* **Catálogo Multirubro:** Filtros automáticos por categoría, buscador en vivo por producto o marca, y ordenamiento por precio o destacados.
* **Control de Stock:** Visualización de disponibilidad en tiempo real (Disponible, Últimas unidades o Agotado).
* **Carrito de Compras:** Selección múltiple de artículos con control de stock para no exceder las existencias disponibles.
* **Cierre de Pedido por WhatsApp:** Al confirmar la compra, se genera automáticamente un mensaje estructurado con el detalle del pedido, precios y subtotales hacia el número del proveedor.
* **Panel de Administración (`/admin`):** Interfaz para cargar nuevos productos, editar información existente y ajustar stock con un solo clic.
* **Sincronización con Google Sheets:** Preparado para leer datos desde una hoja de cálculo publicada en formato CSV y actualizar inventario.
* **Listo para Vercel:** Desarrollado con Next.js y Tailwind CSS para un despliegue inmediato en Vercel.

---

## Cómo poner en marcha el proyecto en local

1. Clonar el repositorio y posicionarse en la carpeta:
   ```bash
   cd Catalogo-Digital-General
   ```

2. Instalar dependencias (solo la primera vez):
   ```bash
   npm install
   ```

3. Iniciar el entorno de desarrollo:
   ```bash
   npm run dev
   ```

4. Abrir en el navegador:
   * **Catálogo para clientes:** `http://localhost:3000`
   * **Panel de administración:** `http://localhost:3000/admin`

---

## Estructura del Proyecto

* `app/`: Rutas de la aplicación (Página principal, panel `/admin` y endpoints de API).
* `src/components/`: Componentes modulares (Catálogo, Tarjetas de producto, Carrito deslizable, Barra de navegación y Pie de página).
* `src/config/site.ts`: Configuración centralizada de marca, teléfono de WhatsApp y moneda.
* `src/context/CartContext.tsx`: Estado global del carrito de compras.
* `src/services/productos.ts`: Conexión y lectura del catálogo desde Google Sheets con respaldo local.
* `src/types/producto.ts`: Modelo de datos de los artículos y pedidos.
