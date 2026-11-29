// Configuración central del catálogo digital
// Modificá estos valores según las necesidades de tu cliente

export interface SiteConfig {
  nombreTienda: string;
  subtitulo: string;
  descripcion: string;
  telefonoWhatsApp: string; // Número internacional sin signos ni espacios, ej: "5493704123456"
  monedaSimbolo: string;
  monedaCodigo: string;
  urlCsvGoogleSheet: string;
  urlWebhookAppsScript?: string;
  redesSociales?: {
    instagram?: string;
    facebook?: string;
  };
}

export const siteConfig: SiteConfig = {
  nombreTienda: process.env.NEXT_PUBLIC_STORE_NAME || "Catálogo Digital",
  subtitulo: "Tu tienda online multirubro",
  descripcion: "Explorá nuestro catálogo de productos en tiempo real, seleccioná lo que quieras y hacé tu pedido directo por WhatsApp.",
  telefonoWhatsApp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "5493704772001",
  monedaSimbolo: "$",
  monedaCodigo: "ARS",
  // URL por defecto para pruebas o integración con Google Sheet publicado como CSV
  urlCsvGoogleSheet:
    process.env.NEXT_PUBLIC_CATALOG_CSV_URL ||
    "",
  urlWebhookAppsScript:
    process.env.NEXT_PUBLIC_APPS_SCRIPT_WEBHOOK ||
    "",
  redesSociales: {
    instagram: "https://instagram.com",
    facebook: "https://facebook.com",
  },
};

// Generador de enlaces seguros hacia la API de WhatsApp (wa.me)
export function generarEnlaceWhatsApp(mensaje: string, numero?: string): string {
  const tel = (numero || siteConfig.telefonoWhatsApp).replace(/\D/g, "");
  return `https://wa.me/${tel}?text=${encodeURIComponent(mensaje.trim())}`;
}
