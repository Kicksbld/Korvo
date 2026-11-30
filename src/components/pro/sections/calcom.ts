import { track } from "@/app/pro/analytics";
import { CAL_LINK, CAL_ORIGIN } from "@/app/pro/urls";

/* Cal.com côté navigateur.

   - fetchSlots : créneaux libres de l'appel découverte (API publique v2,
     sans clé, ouverte à tous les sites).
   - openBooking : ouvre le formulaire de Cal.com dans une fenêtre
     par-dessus la page, directement sur le créneau choisi. Le script de
     Cal.com (lourd) n'est chargé qu'à ce moment-là, ou en avance quand le
     visiteur choisit un créneau (preloadBooking). */

const API = "https://api.cal.com/v2/slots";
const NAMESPACE = "appel-decouverte";

/** Créneaux libres, groupés par jour (« 2026-12-03 ») dans le fuseau donné. */
export type Slots = Record<string, string[]>;

export async function fetchSlots(start: string, end: string, timeZone: string, signal?: AbortSignal): Promise<Slots> {
  const [username, eventTypeSlug] = CAL_LINK.split("/");
  const params = new URLSearchParams({ username, eventTypeSlug, start, end, timeZone });
  const res = await fetch(`${API}?${params}`, { headers: { "cal-api-version": "2024-09-04" }, signal });
  if (!res.ok) throw new Error(`Cal.com ${res.status}`);
  const json = (await res.json()) as { data: Record<string, Array<{ start: string }>> };
  return Object.fromEntries(Object.entries(json.data).map(([day, slots]) => [day, slots.map((s) => s.start)]));
}

type CalApi = ((...args: unknown[]) => void) & {
  ns?: Record<string, (...args: unknown[]) => void>;
  q?: unknown[];
  loaded?: boolean;
};

declare global {
  interface Window {
    Cal?: CalApi;
  }
}

/** Chargeur officiel de Cal.com (embed.js), réécrit en TypeScript : il met
    les appels en file d'attente jusqu'à l'arrivée du script. */
function loadCal(): CalApi {
  if (window.Cal) return window.Cal;
  const queue = (api: { q?: unknown[] }, args: unknown) => (api.q ??= []).push(args);
  const cal = function (...args: unknown[]) {
    if (!cal.loaded) {
      cal.ns = {};
      const script = document.createElement("script");
      script.src = `${CAL_ORIGIN}/embed/embed.js`;
      script.async = true;
      document.head.appendChild(script);
      cal.loaded = true;
    }
    if (args[0] === "init") {
      const namespace = args[1];
      if (typeof namespace === "string") {
        const api = function (...a: unknown[]) {
          queue(api, a);
        } as CalApi;
        cal.ns![namespace] ??= api;
        queue(cal.ns![namespace] as CalApi, args);
        queue(cal, ["initNamespace", namespace]);
      } else queue(cal, args);
      return;
    }
    queue(cal, args);
  } as CalApi;
  window.Cal = cal;
  return cal;
}

/** Couleurs de la page pro (pro-tokens.css), en dur : l'iframe ne voit pas nos variables. */
const THEME = {
  "cal-brand": "#000000",
  "cal-brand-emphasis": "#33322E",
  "cal-brand-text": "#F7F5EE",
  "cal-bg": "#FFFDF7",
  "cal-bg-muted": "#F7F5EE",
  "cal-bg-subtle": "#F1EEE5",
  "cal-bg-emphasis": "#EAE6DA",
  "cal-border": "#D0D0CE",
  "cal-border-subtle": "#E3E2DE",
  "cal-border-booker": "#E3E2DE",
  "cal-text": "#33322E",
  "cal-text-emphasis": "#000000",
  "cal-text-subtle": "#6F6D66",
  "cal-text-muted": "#6F6D66",
};

let ready: ((...args: unknown[]) => void) | null = null;

function namespace() {
  if (ready) return ready;
  const cal = loadCal();
  cal("init", NAMESPACE, { origin: CAL_ORIGIN });
  const ns = cal.ns![NAMESPACE];
  ns("ui", { theme: "light", hideEventTypeDetails: false, cssVarsPerTheme: { light: THEME, dark: THEME } });
  // Mesure d'audience : la réservation est allée au bout.
  ns("on", { action: "bookingSuccessfulV2", callback: () => track("rendez_vous_confirme") });
  ready = ns;
  return ns;
}

/** Charge le script de Cal.com en avance (sans rien afficher). */
export function preloadBooking() {
  namespace();
}

/** Ouvre le formulaire de réservation sur le créneau choisi (ISO). */
export function openBooking(day: string, slot: string, timeZone: string) {
  track("creneau_choisi");
  namespace()("modal", {
    calLink: CAL_LINK,
    config: {
      theme: "light",
      layout: "month_view",
      month: day.slice(0, 7),
      date: day,
      slot: new Date(slot).toISOString(),
      timezone: timeZone,
    },
  });
}
