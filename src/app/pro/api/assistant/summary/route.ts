import { checkSummaryLimits, clientKey, json, readJson, sameOrigin } from "../../../_assistant/guard";
import { sendSummary } from "../../../_assistant/mail";
import { parseSummaryRequest } from "../../../_assistant/validate";

/* Envoi à Killian de la fiche récapitulative, après accord explicite du
   visiteur (case cochée dans le volet). POST /api/assistant/summary.
   Réponse : { ok: true } ou { error: "invalid" | "limit" | "failed" }. */

export const maxDuration = 15;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "invalid" }, 403);

  const parsed = parseSummaryRequest(await readJson(request, 96_000));
  if (!parsed.ok) return json({ error: "invalid" }, 400);

  // Champ piège rempli : un robot. On fait comme si tout s'était bien passé.
  if (parsed.value.website) return json({ ok: true });

  if (!(await checkSummaryLimits(clientKey(request)))) return json({ error: "limit" }, 429);

  return (await sendSummary(parsed.value)) ? json({ ok: true }) : json({ error: "failed" }, 502);
}
