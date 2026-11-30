import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";
import { PRO_URL, proPath } from "./urls";

/* Métadonnées partagées par les pages de la page pro (accueil, mentions
   légales) : URL canonique sur le sous-domaine, hreflang et aperçu de lien.

   L'image d'aperçu est un fichier statique par langue (public/pro/og/),
   rendu par Chrome à partir de scripts/og/pro.html : le moteur d'images de
   Next (satori) ne rend ni les gravures en multiply ni les axes de Fraunces.
   Pour la régénérer : node scripts/og-images.mjs */

const OG_ALT: Record<Locale, string> = {
  fr: "Korvo : « Votre entreprise, à l'heure de l'IA. » Photo de Killian devant le lac d'Annecy gravé.",
  en: "Korvo: “Your business, in the age of AI.” Photo of Killian in front of an engraving of Lake Annecy.",
};

type ProMetadataInput = {
  lang: Locale;
  title: string;
  description: string;
  /** Chemin sans langue ("" = accueil, "mentions-legales"…). */
  path?: string;
};

export function proMetadata({ lang, title, description, path = "" }: ProMetadataInput): Metadata {
  const url = proPath(lang, path);
  const image = {
    url: `/pro/og/${lang}.jpg`,
    width: 1200,
    height: 630,
    alt: OG_ALT[lang],
    type: "image/jpeg",
  };

  return {
    metadataBase: new URL(PRO_URL),
    title,
    description,
    alternates: {
      canonical: url,
      languages: { fr: proPath("fr", path), en: proPath("en", path), "x-default": proPath("fr", path) },
    },
    openGraph: {
      type: "website",
      siteName: "Korvo",
      url,
      locale: lang === "fr" ? "fr_FR" : "en_US",
      alternateLocale: lang === "fr" ? "en_US" : "fr_FR",
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
