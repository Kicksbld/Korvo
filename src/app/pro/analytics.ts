import type { PostHog } from "posthog-js";

/* Mesure d'audience de la page pro : chargement de PostHog et événements.
   Lancé par src/instrumentation-client.ts (page pro seulement, hors local).

   Événements envoyés, en plus des pages vues :
   - reserver_clic : un bouton « Réserver… » (lien vers #contact)
   - whatsapp_clic, email_clic : les liens de contact
   - creneau_choisi : « Confirmer » dans le calendrier (le formulaire
     Cal.com s'ouvre)
   - rendez_vous_confirme : Cal.com confirme la réservation */

/* Le client est rangé sur window : ce module est inclus à la fois dans
   instrumentation-client et dans les composants, qui ne partagent pas
   forcément la même instance de module. */
declare global {
  interface Window {
    __korvoPosthog?: PostHog;
  }
}

let loading: Promise<PostHog | null> | null = null;

export function loadAnalytics(): Promise<PostHog | null> {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!token || !host) return Promise.resolve(null);

  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(token, {
        api_host: host,
        defaults: "2026-08-30",
        persistence: "memory",
        person_profiles: "identified_only",
        autocapture: false,
        disable_session_recording: true,
        disable_surveys: true,
        advanced_disable_flags: true,
      });
      window.__korvoPosthog = posthog;
      document.addEventListener("click", onClick, { capture: true });
      return posthog;
    })
    .catch(() => null);
  return loading;
}

/** Envoie un événement si la mesure est active (sinon, ne fait rien). */
export function track(event: string, properties?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  window.__korvoPosthog?.capture(event, properties);
}

/** Clics sur les liens d'action, repérés par leur adresse. */
function onClick(e: MouseEvent) {
  const link = (e.target as Element | null)?.closest?.("a[href]");
  if (!link) return;
  const href = link.getAttribute("href") ?? "";
  const label = link.textContent?.trim().slice(0, 60);
  if (href.includes("wa.me/")) track("whatsapp_clic", { label });
  else if (href.startsWith("mailto:")) track("email_clic", { label });
  else if (href.endsWith("#contact")) track("reserver_clic", { label });
}
