import "server-only";
import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/* Garde-fous des routes de l'assistant.

   - Requêtes acceptées seulement depuis la page elle-même (même origine).
   - Limites de débit dans Upstash Redis (compteurs temporaires, effacés
     seuls) : par IP, par conversation et au total, pour plafonner la
     dépense même si quelqu'un insiste.
   - L'IP n'est jamais stockée en clair : seule son empreinte sert de clé.

   Si Redis ne répond pas (ou n'est pas configuré en local), on laisse
   passer : le plafond de dépense du compte Anthropic reste le dernier
   filet. */

const hasRedis = Boolean(
  (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
    (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN),
);
const redis = hasRedis ? Redis.fromEnv() : null;

function limiter(prefix: string, tokens: number, window: Parameters<typeof Ratelimit.slidingWindow>[1]) {
  return redis
    ? new Ratelimit({ redis, prefix: `korvo:assistant:${prefix}`, limiter: Ratelimit.slidingWindow(tokens, window), timeout: 1500 })
    : null;
}

const LIMITS = {
  /** Messages : rafale par IP, journée par IP, par conversation, total du jour. */
  chatBurst: limiter("chat:burst", 8, "1 m"),
  chatIp: limiter("chat:ip", 60, "1 d"),
  chatSession: limiter("chat:session", 25, "1 d"),
  chatAll: limiter("chat:all", 2000, "1 d"),
  /** Envois de fiches à Killian : par IP et total du jour. */
  summaryIp: limiter("summary:ip", 3, "1 d"),
  summaryAll: limiter("summary:all", 40, "1 d"),
};

async function allowed(checks: Array<[Ratelimit | null, string]>): Promise<boolean> {
  try {
    const results = await Promise.all(checks.map(([l, key]) => (l ? l.limit(key) : null)));
    return results.every((r) => r === null || r.success);
  } catch (error) {
    console.error("[assistant] limites indisponibles", error instanceof Error ? error.message : error);
    return true;
  }
}

export function checkChatLimits(ip: string, sessionId: string): Promise<boolean> {
  return allowed([
    [LIMITS.chatAll, "all"],
    [LIMITS.chatBurst, ip],
    [LIMITS.chatIp, ip],
    [LIMITS.chatSession, sessionId],
  ]);
}

export function checkSummaryLimits(ip: string): Promise<boolean> {
  return allowed([
    [LIMITS.summaryAll, "all"],
    [LIMITS.summaryIp, ip],
  ]);
}

/** Empreinte de l'IP du visiteur (jamais l'IP en clair). */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "inconnue";
  return createHash("sha256").update(`korvo-assistant:${ip}`).digest("base64url").slice(0, 22);
}

/** La requête vient-elle de la page elle-même ? */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Lit un corps JSON en refusant les corps trop lourds. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
