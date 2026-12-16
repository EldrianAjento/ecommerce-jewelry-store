import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { SearchDialog } from "@/components/catalog/SearchDialog";
import { MotionProvider } from "@/components/layout/MotionProvider";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { getCatalogProducts } from "@/features/catalog/queries";
import "./globals.css";

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "KASÉRA — Fine Jewelry | Luxury Jewelry & Virtual Try-On Philippines",
    template: "%s | KASÉRA — Fine Jewelry",
  },
  description:
    "KASÉRA — Fine Jewelry inspired by founders Kamil and Sarah. Handcrafted in 18K solid gold, GIA-certified diamonds, and Philippine South Sea pearls with interactive Split Viewer and Virtual Try-On Studio.",
};

export const viewport: Viewport = {
  themeColor: "#FAF8F4",
  width: "device-width",
  initialScale: 1,
};

interface RootLayoutProps {
  children: ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const { products } = await getCatalogProducts();

  return (
    <html
      lang="en-PH"
      className={`${cormorantGaramond.variable} ${plusJakartaSans.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-ivory font-sans text-obsidian">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-md focus:bg-obsidian focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ivory focus:outline-none focus:ring-2 focus:ring-gold"
        >
          Skip to main content
        </a>

        <MotionProvider>
          <StoreProvider catalogProducts={products}>
            <SiteHeader />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <SiteFooter />
            <CartDrawer />
            <SearchDialog products={products} />
          </StoreProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
