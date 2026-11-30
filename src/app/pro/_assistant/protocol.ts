/* Échanges entre le volet de l'assistant (navigateur) et ses deux routes
   serveur (src/app/pro/api/assistant/). Fichier partagé : aucun secret ici.

   La conversation vit dans le navigateur et n'est conservée nulle part :
   chaque envoi renvoie l'historique au serveur, qui le revalide. */

import type { Currency } from "../content/types";

/** Les offres que l'assistant peut afficher en carte (prix tirés de la grille). */
export const OFFER_KEYS = ["essentiel", "autonome", "automatisation", "assistant", "serenite"] as const;
export type OfferKey = (typeof OFFER_KEYS)[number];

export const CURRENCIES: readonly Currency[] = ["eur", "chf"];

/** Fiche récapitulative proposée par l'assistant, modifiable par le visiteur. */
export interface SummaryFields {
  name: string;
  company: string;
  phone: string;
  email: string;
  need: string;
}

export const SUMMARY_KEYS = ["name", "company", "phone", "email", "need"] as const satisfies readonly (keyof SummaryFields)[];

/* ── Limites (partagées : le navigateur les applique avant l'envoi,
      le serveur les vérifie de nouveau) ─────────────────────────── */

/** Longueur maximale d'un message du visiteur. */
export const MAX_MESSAGE_LENGTH = 500;
/** Messages du visiteur par conversation. */
export const MAX_USER_MESSAGES = 20;
/** Longueur maximale de chaque champ de la fiche. */
export const SUMMARY_LIMITS: Record<keyof SummaryFields, number> = {
  name: 80,
  company: 120,
  phone: 30,
  email: 120,
  need: 1200,
};

/* ── Historique envoyé au serveur ─────────────────────────────── */

export type AssistantPart =
  | { type: "text"; text: string }
  | { type: "offer"; id: string; offer: OfferKey; currency: Currency }
  | { type: "summary"; id: string; fields: SummaryFields; sent: boolean };

export type WireMessage = { role: "user"; text: string } | { role: "assistant"; parts: AssistantPart[] };

export interface ChatRequest {
  lang: "fr" | "en";
  sessionId: string;
  messages: WireMessage[];
}

export interface SummaryRequest {
  lang: "fr" | "en";
  sessionId: string;
  fields: SummaryFields;
  consent: boolean;
  /** Échange résumé pour Killian (texte seul). */
  transcript: Array<{ role: "user" | "assistant"; text: string }>;
  /** Champ piège, invisible : rempli seulement par les robots. */
  website: string;
}

/* ── Réponse en continu (une ligne JSON par événement) ───────── */

export type ErrorReason = "limit" | "unavailable" | "refusal" | "invalid" | "too_long";

export type StreamEvent =
  | { type: "text"; text: string }
  | { type: "offer"; id: string; offer: OfferKey; currency: Currency }
  | { type: "summary"; id: string; fields: SummaryFields }
  | { type: "error"; reason: ErrorReason }
  | { type: "done" };

/** Chemin des routes : /api/… sur le sous-domaine (le proxy ajoute /pro),
    /pro/api/… sur les aperçus Vercel où la page est servie sous /pro. */
export function assistantEndpoint(path: "" | "/summary" = ""): string {
  const prefix = typeof window !== "undefined" && window.location.pathname.startsWith("/pro") ? "/pro" : "";
  return `${prefix}/api/assistant${path}`;
}
