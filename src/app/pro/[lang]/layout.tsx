import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Source_Sans_3 } from "next/font/google";
import localFont from "next/font/local";
import "../pro.css";
import { hasLocale, locales } from "@/i18n/config";
import { getProContent } from "../content";
import { PreviewLinks } from "@/components/pro/PreviewLinks";
import { proMetadata } from "../seo";

/* Mise en page racine de la page pro (pro.korvo-studio.fr).

   Deuxième mise en page racine du projet, à côté de src/app/[lang]/layout.tsx
   (portfolio) : son propre <html>, ses propres styles (pro.css) et ses propres
   polices. Rien n'est partagé avec le portfolio, et passer de l'un à l'autre
   recharge la page entièrement (voulu). */

// Fraunces (remplace The Seasons), auto-hébergée et figée sur les réglages de
// la maquette : graisse 400 et WONK 1 fixés, seule la taille optique (opsz)
// reste variable. 35 Ko au lieu de 67 avec next/font/google, qui embarque
// toute la plage de graisses et l'axe WONK dès qu'on demande un axe.
// Sous-ensemble « latin » de :
//   https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,WONK@9..144,400,1
const fraunces = localFont({
  src: "../fonts/fraunces-400-wonk.woff2",
  weight: "400",
  variable: "--font-pro-display",
  display: "swap",
  fallback: ["Georgia", "serif"],
  adjustFontFallback: "Times New Roman",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-pro-body",
  display: "swap",
});

// Caveat : seulement pour les petites annotations manuscrites (« à votre nom »,
// « in your name » et la légende du portrait). Sous-ensemble réduit aux lettres
// de ces textes (17 Ko au lieu de 48) : minuscules a-z, K, A, G, é, è, à,
// virgule et espace. Un caractère absent s'affiche dans une écriture de
// secours. Si ces textes changent, régénérer le fichier avec le paramètre
// « text » de Google Fonts :
//   https://fonts.googleapis.com/css2?family=Caveat:wght@400&text=<caractères>
const caveat = localFont({
  src: "../fonts/caveat-subset.woff2",
  weight: "400",
  variable: "--font-pro-hand",
  display: "swap",
  preload: false,
  fallback: ["cursive"],
});

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const viewport: Viewport = {
  themeColor: "#f7f5ee",
};

export async function generateMetadata(props: LayoutProps<"/pro/[lang]">): Promise<Metadata> {
  const { lang } = await props.params;
  if (!hasLocale(lang)) notFound();
  const content = await getProContent(lang);
  return proMetadata({ lang, title: content.meta.title, description: content.meta.description });
}

export default async function ProRootLayout(props: LayoutProps<"/pro/[lang]">) {
  const { lang } = await props.params;
  if (!hasLocale(lang)) notFound();

  return (
    <html lang={lang} data-scroll-behavior="smooth" className={`${fraunces.variable} ${sourceSans.variable} ${caveat.variable}`}>
      <body className="min-h-dvh bg-paper text-ink">
        {/* Sans JavaScript : les cartes du hero (masquées en attendant leur
            animation, voir pro-motion.css) restent visibles. */}
        <noscript>
          <style>{".drop-card{opacity:1!important;animation:none!important}"}</style>
        </noscript>
        {props.children}
        <PreviewLinks />
      </body>
    </html>
  );
}
