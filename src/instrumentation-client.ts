/* Mesure d'audience de la page pro (PostHog, hébergé en Europe).

   - Page pro seulement : pro.korvo-studio.fr, ou /pro/… sur les aperçus
     Vercel. Le portfolio n'est pas mesuré.
   - Sans cookie ni stockage local (persistence "memory") : chaque visite est
     anonyme et rien n'est déposé sur l'appareil, donc pas de bandeau.
     Pas de profils de personnes, pas d'enregistrement de session.
   - Chargé quand le navigateur est libre, après l'affichage : le script
     n'entre pas dans le premier chargement de la page.
   - Rien en local (localhost, IP) ni sans clé : NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
     et NEXT_PUBLIC_POSTHOG_HOST sont posées dans Vercel.

   Les scans de la carte de visite arrivent avec ?src=carte dans l'adresse
   ($current_url). Les clics et la réservation : src/app/pro/analytics.ts. */

import { loadAnalytics } from "./app/pro/analytics";

function isProPage(): boolean {
  const { hostname, pathname } = window.location;
  return hostname.startsWith("pro.") || pathname === "/pro" || pathname.startsWith("/pro/");
}

function isLocal(): boolean {
  const { hostname } = window.location;
  return hostname.endsWith("localhost") || /^[\d.]+$/.test(hostname);
}

if (isProPage() && !isLocal()) {
  const start = () => void loadAnalytics();
  // Safari n'a pas requestIdleCallback : on attend alors un peu après le chargement.
  const whenIdle = () =>
    typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(start, { timeout: 4000 })
      : window.setTimeout(start, 1500);
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
}
