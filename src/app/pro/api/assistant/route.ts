import Anthropic from "@anthropic-ai/sdk";
import { checkChatLimits, clientKey, json, readJson, sameOrigin } from "../../_assistant/guard";
import { TOOLS, systemPrompt, toolResultText } from "../../_assistant/prompt";
import { CURRENCIES, OFFER_KEYS, SUMMARY_KEYS, SUMMARY_LIMITS, type StreamEvent, type SummaryFields } from "../../_assistant/protocol";
import { parseChatRequest, toApiMessages } from "../../_assistant/validate";

/* Assistant IA de la page pro (phase 5).

   POST /api/assistant (réécrit en /pro/api/assistant par src/proxy.ts)
   Corps : ChatRequest (protocol.ts). Réponse : une ligne JSON par événement
   (texte au fil de l'eau, cartes d'offre, fiche récapitulative, erreur, fin).

   Modèle : Claude Haiku 5.5, petit et rapide (docs/dev-page-pro.md §1).
   Les cartes sont des outils « d'affichage » : le serveur répond lui-même
   à l'appel (« carte affichée ») et laisse le modèle finir sa réponse,
   dans la même requête. */

export const maxDuration = 30;

const MODEL = "claude-haiku-5-5";
/** Réflexion comprise : la réponse visible reste courte (consigne du prompt). */
const MAX_TOKENS = 2000;
/** Effort de réflexion. Réglable sans toucher au code (ASSISTANT_EFFORT),
    pour comparer sur le jeu de test (scripts/test-assistant.mjs). */
const EFFORTS = ["low", "medium", "high"] as const;
const EFFORT = EFFORTS.find((e) => e === process.env.ASSISTANT_EFFORT) ?? "medium";
/** Allers-retours d'outils maximum dans une même réponse. */
const MAX_TURNS = 4;

const client = new Anthropic({ maxRetries: 1, timeout: 25_000 });

function toCard(block: Anthropic.ToolUseBlock): StreamEvent | null {
  const input = block.input as Record<string, unknown>;
  if (block.name === "show_offer") {
    const offer = OFFER_KEYS.find((k) => k === input.offer);
    const currency = CURRENCIES.find((c) => c === input.currency) ?? "eur";
    return offer ? { type: "offer", id: block.id, offer, currency } : null;
  }
  if (block.name === "propose_summary") {
    const fields = {} as SummaryFields;
    for (const key of SUMMARY_KEYS) {
      const value = input[key];
      fields[key] = typeof value === "string" ? value.trim().slice(0, SUMMARY_LIMITS[key]) : "";
    }
    return { type: "summary", id: block.id, fields };
  }
  return null;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "invalid" }, 403);

  const parsed = parseChatRequest(await readJson(request, 64_000));
  if (!parsed.ok) return json({ error: parsed.reason }, parsed.reason === "limit" ? 429 : 400);
  const { lang, sessionId, messages } = parsed.value;

  if (!(await checkChatLimits(clientKey(request), sessionId))) return json({ error: "limit" }, 429);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: "unavailable" }, 503);

  const system = await systemPrompt(lang);
  const history = toApiMessages(messages);
  const encoder = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));

      try {
        for (let turn = 0; turn < MAX_TURNS; turn++) {
          const stream = client.messages.stream(
            {
              model: MODEL,
              max_tokens: MAX_TOKENS,
              system,
              tools: TOOLS,
              messages: history,
              thinking: { type: "adaptive" },
              output_config: { effort: EFFORT },
              cache_control: { type: "ephemeral" },
            },
            { signal: request.signal },
          );

          for await (const event of stream) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              send({ type: "text", text: event.delta.text });
            }
          }
          const message = await stream.finalMessage();

          if (message.stop_reason === "refusal") {
            send({ type: "error", reason: "refusal" });
            break;
          }
          const toolUses = message.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
          // Fin normale, ou réponse coupée : un appel d'outil tronqué n'est jamais exécuté.
          if (message.stop_reason !== "tool_use" || toolUses.length === 0) break;

          const results: Anthropic.ToolResultBlockParam[] = toolUses.map((block) => {
            const card = toCard(block);
            if (!card) return { type: "tool_result", tool_use_id: block.id, content: "Outil inconnu ou entrée invalide.", is_error: true };
            send(card);
            return { type: "tool_result", tool_use_id: block.id, content: toolResultText(card.type === "offer" ? "offer" : "summary") };
          });
          // Contenu renvoyé tel quel (blocs de réflexion compris), puis les résultats.
          history.push({ role: "assistant", content: message.content }, { role: "user", content: results });
        }
        send({ type: "done" });
      } catch (error) {
        if (!request.signal.aborted) {
          const status = error instanceof Anthropic.APIError ? error.status : undefined;
          console.error("[assistant] erreur du modèle", status ?? (error instanceof Error ? error.name : error));
          send({ type: "error", reason: "unavailable" });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
