import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/src/context/CartContext";
import Navbar from "@/src/components/layout/Navbar";
import Footer from "@/src/components/layout/Footer";
import CarritoDrawer from "@/src/components/cart/CarritoDrawer";
import { siteConfig } from "@/src/config/site";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.nombreTienda} | Catálogo Web`,
    template: `%s | ${siteConfig.nombreTienda}`,
  },
  description: siteConfig.descripcion,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <html
      lang="es"
      className={`${fraunces.variable} ${plusJakartaSans.variable}`}
    >
      <body className="flex flex-col min-h-screen bg-[#F8F7F4] text-[#141619] antialiased selection:bg-[#16424B]/15 selection:text-[#141619]">
        <CartProvider>
          <Navbar />
          <CarritoDrawer />
          <div className="flex-1">{children}</div>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
