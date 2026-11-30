// Configuración central del catálogo digital (sin marca).
// Todos los valores se definen por variables de entorno (ver .env.example).

export interface SiteConfig {
  nombreTienda: string;
  subtitulo: string;
  descripcion: string;
  telefonoWhatsApp: string; // Número internacional solo dígitos, ej: "5491100000000"
  monedaSimbolo: string;
  monedaCodigo: string;
  urlCsvGoogleSheet: string;
}

export const siteConfig: SiteConfig = {
  nombreTienda: process.env.NEXT_PUBLIC_STORE_NAME || "Catálogo Digital",
  subtitulo: process.env.NEXT_PUBLIC_STORE_SUBTITLE || "Catálogo de productos",
  descripcion:
    process.env.NEXT_PUBLIC_STORE_DESCRIPTION ||
    "Explorá el catálogo, armá tu lista y consultanos disponibilidad y precio vigente por WhatsApp.",
  telefonoWhatsApp: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, ""),
  monedaSimbolo: process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || "$",
  monedaCodigo: process.env.NEXT_PUBLIC_CURRENCY_CODE || "ARS",
  urlCsvGoogleSheet: process.env.NEXT_PUBLIC_CATALOG_CSV_URL || "",
};

// Indica si hay un número de WhatsApp válido configurado
export function tieneWhatsAppConfigurado(numero?: string): boolean {
  const tel = (numero || siteConfig.telefonoWhatsApp).replace(/\D/g, "");
  return tel.length >= 8;
}

// Generador de enlaces hacia la API de WhatsApp (wa.me)
export function generarEnlaceWhatsApp(mensaje: string, numero?: string): string {
  const tel = (numero || siteConfig.telefonoWhatsApp).replace(/\D/g, "");
  const texto = encodeURIComponent(mensaje.trim());
  // Sin número configurado, wa.me permite elegir el contacto manualmente
  return tel ? `https://wa.me/${tel}?text=${texto}` : `https://wa.me/?text=${texto}`;
}
