import type { MetadataRoute } from "next";
import { PRO_URL } from "./urls";

/* Sitemap de la page pro, servi sur pro.korvo-studio.fr/sitemap.xml
   (src/proxy.ts réécrit ce chemin vers /pro/sitemap.xml). Le français à la
   racine, l'anglais sous /en. Les mentions légales, non indexées, n'y sont
   pas. */

const languages = {
  fr: `${PRO_URL}/`,
  en: `${PRO_URL}/en`,
  "x-default": `${PRO_URL}/`,
};

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${PRO_URL}/`, lastModified: new Date(), changeFrequency: "monthly", priority: 1, alternates: { languages } },
    { url: `${PRO_URL}/en`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8, alternates: { languages } },
  ];
}
