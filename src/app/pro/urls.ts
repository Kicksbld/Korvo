import type { Locale } from "@/i18n/config";

/* URLs publiques de la page pro.

   La page n'est servie que sur son sous-domaine (pro.korvo-studio.fr en
   production, pro.localhost:3000 en local) : src/proxy.ts réécrit "/" vers
   /pro/fr et "/en" vers /pro/en. Les liens internes s'écrivent donc
   toujours sans le préfixe /pro. */

export const PRO_HOST = "pro.korvo-studio.fr";
export const PRO_URL = `https://${PRO_HOST}`;
export const PORTFOLIO_URL = "https://korvo-studio.fr";

/** Chemin public d'une page pro dans une langue donnée ("" = accueil). */
export function proPath(lang: Locale, path = ""): string {
  const clean = path.replace(/^\/+/, "");
  if (lang === "fr") return `/${clean}`;
  return clean ? `/en/${clean}` : "/en";
}

/** Même chemin quand la page est servie sous /pro (aperçus Vercel, test
    sur téléphone via l'IP du Mac) : "/" → "/pro/fr", "/en/x" → "/pro/en/x".
    Appliqué dans le navigateur par PreviewLinks aux liens data-pro-link. */
export function previewPath(publicPath: string): string {
  const [, first = "", ...rest] = publicPath.split("/");
  const lang = first === "en" ? "en" : "fr";
  const tail = (first === "en" ? rest : [first, ...rest]).filter(Boolean).join("/");
  return `/pro/${lang}${tail ? `/${tail}` : ""}`;
}

/* Liens de contact (phase 4). */

/** Tous les boutons « Réserver… » mènent à la section Contact, où le
    calendrier est intégré (sur mobile comme sur desktop). */
export const BOOKING_HREF = "#contact";

/** Événement Cal.com « Appel découverte — 20 min », sous la forme
    "pseudo/slug-de-l-evenement" (fin de l'URL publique cal.com/…).
    Vide : le calendrier n'est pas chargé, seul le message d'attente s'affiche. */
export const CAL_LINK = "korvo-studio/appel-decouverte";
export const CAL_ORIGIN = "https://app.cal.com";
export const CAL_PUBLIC_URL = CAL_LINK ? `https://cal.com/${CAL_LINK}` : "";

const WHATSAPP_NUMBER = "33603850349";
const EMAIL = "killian.boularand@icloud.com";

/** Conversation WhatsApp avec un message prérempli (modifiable par le visiteur). */
export function whatsappHref(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** E-mail avec un objet prérempli. */
export function emailHref(subject: string): string {
  return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;
}
