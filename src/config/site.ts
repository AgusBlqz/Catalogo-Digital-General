// Configuración central del catálogo digital
// Los valores públicos se leen exclusivamente desde variables de entorno NEXT_PUBLIC_*

export interface SiteConfig {
  nombreTienda: string;
  subtitulo: string;
  descripcion: string;
  telefonoWhatsApp: string;
  monedaSimbolo: string;
  monedaCodigo: string;
}

export const siteConfig: SiteConfig = {
  nombreTienda: process.env.NEXT_PUBLIC_STORE_NAME || "Catálogo Digital",
  subtitulo: process.env.NEXT_PUBLIC_STORE_SUBTITLE || "Tu tienda online multirubro",
  descripcion:
    process.env.NEXT_PUBLIC_STORE_DESCRIPTION ||
    "Explorá nuestro catálogo de productos en tiempo real, seleccioná lo que quieras y hacé tu pedido directo por WhatsApp.",
  telefonoWhatsApp: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").trim(),
  monedaSimbolo: process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || "$",
  monedaCodigo: process.env.NEXT_PUBLIC_CURRENCY_CODE || "ARS",
};

function limpiarTelefonoWhatsApp(numero?: string): string {
  return (numero ?? siteConfig.telefonoWhatsApp).replace(/\D/g, "");
}

export function tieneWhatsAppConfigurado(numero?: string): boolean {
  return limpiarTelefonoWhatsApp(numero).length > 0;
}

// Generador seguro de enlaces hacia la API de WhatsApp (wa.me).
// Retorna "" si no hay número configurado para evitar enlaces rotos.
export function generarEnlaceWhatsApp(mensaje: string, numero?: string): string {
  const tel = limpiarTelefonoWhatsApp(numero);
  if (!tel) {
    return "";
  }
  return `https://wa.me/${tel}?text=${encodeURIComponent(mensaje.trim())}`;
}
