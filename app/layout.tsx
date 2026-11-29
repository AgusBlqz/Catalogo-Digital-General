import type { Metadata } from 'next';
import './globals.css';
import { CartProvider } from '@/src/context/CartContext';
import Navbar from '@/src/components/layout/Navbar';
import Footer from '@/src/components/layout/Footer';
import CarritoDrawer from '@/src/components/cart/CarritoDrawer';
import { siteConfig } from '@/src/config/site';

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
    <html lang="es">
      <body className="flex flex-col min-h-screen bg-slate-50 text-slate-900">
        <CartProvider>
          <Navbar />
          <CarritoDrawer />
          <div className="flex-1">
            {children}
          </div>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
