import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { toolResultText } from "./prompt";
import {
  CURRENCIES,
  MAX_MESSAGE_LENGTH,
  MAX_USER_MESSAGES,
  OFFER_KEYS,
  SUMMARY_KEYS,
  SUMMARY_LIMITS,
  type AssistantPart,
  type ChatRequest,
  type SummaryFields,
  type SummaryRequest,
  type WireMessage,
} from "./protocol";

/* Validation de tout ce qui arrive du navigateur. L'historique est renvoyé
   par le visiteur à chaque message : on le revérifie entièrement (forme,
   tailles, identifiants) avant de le transmettre au modèle. */

const MAX_ASSISTANT_TEXT = 3000;
const MAX_PARTS = 12;
const TOOL_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SESSION_ID = /^[A-Za-z0-9-]{8,64}$/;

type Result<T> = { ok: true; value: T } | { ok: false; reason: "invalid" | "too_long" | "limit" };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isString = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

function parseFields(v: unknown): SummaryFields | null {
  if (!isObject(v)) return null;
  const fields = {} as SummaryFields;
  for (const key of SUMMARY_KEYS) {
    const value = v[key];
    if (!isString(value, SUMMARY_LIMITS[key])) return null;
    fields[key] = value;
  }
  return fields;
}

function parsePart(v: unknown): AssistantPart | null {
  if (!isObject(v)) return null;
  if (v.type === "text") return isString(v.text, MAX_ASSISTANT_TEXT) ? { type: "text", text: v.text } : null;
  if (typeof v.id !== "string" || !TOOL_ID.test(v.id)) return null;
  if (v.type === "offer") {
    const offer = OFFER_KEYS.find((k) => k === v.offer);
    const currency = CURRENCIES.find((c) => c === v.currency);
    return offer && currency ? { type: "offer", id: v.id, offer, currency } : null;
  }
  if (v.type === "summary") {
    const fields = parseFields(v.fields);
    return fields && typeof v.sent === "boolean" ? { type: "summary", id: v.id, fields, sent: v.sent } : null;
  }
  return null;
}

export function parseChatRequest(body: unknown): Result<ChatRequest> {
  if (!isObject(body) || !Array.isArray(body.messages)) return { ok: false, reason: "invalid" };
  const { lang, sessionId } = body;
  if ((lang !== "fr" && lang !== "en") || typeof sessionId !== "string" || !SESSION_ID.test(sessionId)) {
    return { ok: false, reason: "invalid" };
  }
  if (body.messages.length === 0 || body.messages.length > MAX_USER_MESSAGES * 2 + 2) return { ok: false, reason: "limit" };

  const messages: WireMessage[] = [];
  for (const m of body.messages) {
    if (!isObject(m)) return { ok: false, reason: "invalid" };
    if (m.role === "user") {
      if (typeof m.text !== "string" || !m.text.trim()) return { ok: false, reason: "invalid" };
      if (m.text.length > MAX_MESSAGE_LENGTH) return { ok: false, reason: "too_long" };
      messages.push({ role: "user", text: m.text });
    } else if (m.role === "assistant") {
      if (!Array.isArray(m.parts) || m.parts.length > MAX_PARTS) return { ok: false, reason: "invalid" };
      const parts = m.parts.map(parsePart);
      if (parts.some((p) => p === null)) return { ok: false, reason: "invalid" };
      messages.push({ role: "assistant", parts: parts as AssistantPart[] });
    } else {
      return { ok: false, reason: "invalid" };
    }
  }

  if (messages.at(-1)?.role !== "user") return { ok: false, reason: "invalid" };
  if (messages.filter((m) => m.role === "user").length > MAX_USER_MESSAGES) return { ok: false, reason: "limit" };
  return { ok: true, value: { lang, sessionId, messages } };
}

/** Historique du navigateur → messages de l'API. Chaque carte redevient un
    appel d'outil suivi de son résultat, comme lors de la réponse d'origine. */
export function toApiMessages(messages: WireMessage[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  const push = (role: "user" | "assistant", blocks: Anthropic.ContentBlockParam[]) => {
    if (blocks.length === 0) return;
    const last = out.at(-1);
    // Deux messages consécutifs du même rôle (réponse échouée) : on les fusionne.
    if (last && last.role === role && Array.isArray(last.content)) last.content.push(...blocks);
    else out.push({ role, content: blocks });
  };

  for (const m of messages) {
    if (m.role === "user") {
      push("user", [{ type: "text", text: m.text }]);
      continue;
    }
    let pending: Anthropic.ContentBlockParam[] = [];
    for (const part of m.parts) {
      if (part.type === "text") {
        if (part.text.trim()) pending.push({ type: "text", text: part.text });
        continue;
      }
      const input =
        part.type === "offer" ? { offer: part.offer, currency: part.currency } : (part.fields as unknown as Record<string, unknown>);
      pending.push({ type: "tool_use", id: part.id, name: part.type === "offer" ? "show_offer" : "propose_summary", input });
      push("assistant", pending);
      pending = [];
      push("user", [
        { type: "tool_result", tool_use_id: part.id, content: toolResultText(part.type, part.type === "summary" && part.sent) },
      ]);
    }
    push("assistant", pending);
  }

  // L'API commence toujours par un message du visiteur.
  while (out[0]?.role === "assistant") out.shift();
  return out;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseSummaryRequest(body: unknown): Result<SummaryRequest> {
  if (!isObject(body)) return { ok: false, reason: "invalid" };
  const { lang, sessionId, consent, website, transcript } = body;
  if ((lang !== "fr" && lang !== "en") || typeof sessionId !== "string" || !SESSION_ID.test(sessionId)) {
    return { ok: false, reason: "invalid" };
  }
  const raw = parseFields(body.fields);
  if (!raw || consent !== true || typeof website !== "string") return { ok: false, reason: "invalid" };

  const fields = Object.fromEntries(SUMMARY_KEYS.map((k) => [k, raw[k].trim()])) as unknown as SummaryFields;
  if (!fields.name || !fields.need || (!fields.phone && !fields.email)) return { ok: false, reason: "invalid" };
  if (fields.email && !EMAIL.test(fields.email)) return { ok: false, reason: "invalid" };

  if (!Array.isArray(transcript) || transcript.length > MAX_USER_MESSAGES * 2 + 2) return { ok: false, reason: "invalid" };
  const lines: SummaryRequest["transcript"] = [];
  for (const line of transcript) {
    if (!isObject(line) || (line.role !== "user" && line.role !== "assistant") || !isString(line.text, MAX_ASSISTANT_TEXT)) {
      return { ok: false, reason: "invalid" };
    }
    lines.push({ role: line.role, text: line.text });
  }
  return { ok: true, value: { lang, sessionId, fields, consent: true, transcript: lines, website } };
}
