"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { OfferCards } from "@/app/pro/_assistant/offers";
import {
  MAX_MESSAGE_LENGTH,
  SUMMARY_LIMITS,
  assistantEndpoint,
  type AssistantPart,
  type ErrorReason,
  type StreamEvent,
  type SummaryFields,
  type SummaryRequest,
  type WireMessage,
} from "@/app/pro/_assistant/protocol";
import type { AssistantContent } from "@/app/pro/content/types";
import { cx } from "../cx";
import { CloseIcon, SendIcon, WhatsAppIcon } from "../icons";
import { TypingPlaceholder } from "./TypingPlaceholder";

/* Volet de l'assistant IA (phase 5), réellement fonctionnel.

   - La conversation vit dans la page : rien n'est enregistré, un
     rechargement repart de zéro.
   - Les réponses arrivent au fil de l'eau (une ligne JSON par événement,
     voir src/app/pro/_assistant/protocol.ts).
   - L'assistant peut afficher des cartes d'offre (prix tirés de la grille,
     jamais écrits par le modèle) et une fiche récapitulative : le visiteur
     la vérifie, coche son accord et l'envoie lui-même à Killian.
   - Lecteurs d'écran : les réponses terminées sont annoncées une fois
     entières (pas mot à mot pendant l'écriture).

   Une seule instance : volet seul sous 1280 px, habillé en écran de
   téléphone au-delà (classes xl:, le téléphone est dans DemoAssistant).
   La conversation survit donc à un changement de taille de fenêtre. */

type ChatItem =
  | { kind: "user"; id: number; text: string }
  | { kind: "assistant"; id: number; parts: AssistantPart[]; streaming: boolean }
  | { kind: "notice"; id: number; reason: ErrorReason };

interface Props {
  t: AssistantContent;
  cards: OfferCards;
  lang: "fr" | "en";
  bookingHref: string;
  whatsappHref: string;
}

/** Le modèle écrit en texte brut ; on retire un éventuel gras Markdown. */
const clean = (text: string) => text.replace(/\*\*|__/g, "");

function toWire(items: ChatItem[]): WireMessage[] {
  const out: WireMessage[] = [];
  for (const item of items) {
    if (item.kind === "user") out.push({ role: "user", text: item.text });
    else if (item.kind === "assistant" && !item.streaming && item.parts.length > 0) out.push({ role: "assistant", parts: item.parts });
  }
  return out;
}

function transcriptOf(items: ChatItem[]): SummaryRequest["transcript"] {
  return toWire(items).map((m) =>
    m.role === "user"
      ? { role: "user" as const, text: m.text }
      : {
          role: "assistant" as const,
          text: m.parts
            .map((p) => (p.type === "text" ? clean(p.text) : p.type === "offer" ? `[carte : ${p.offer}]` : "[fiche récapitulative]"))
            .join("\n")
            .slice(0, 3000),
        },
  );
}

export function AssistantChat({ t, cards, lang, bookingHref, whatsappHref }: Props) {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState("");

  const nextId = useRef(1);
  const sessionId = useRef("");
  const abort = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const inputId = useId();
  const privacyId = useId();

  useEffect(() => () => abort.current?.abort(), []);

  // Suit la fin de la conversation, sauf si le visiteur est remonté la relire.
  // scrollTop (et non scrollIntoView) : seule la liste défile, jamais la page.
  useEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [items]);

  const onScroll = () => {
    const list = listRef.current;
    if (list) stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
  };

  const updateLast = (fn: (item: Extract<ChatItem, { kind: "assistant" }>) => ChatItem) =>
    setItems((prev) => {
      const last = prev.at(-1);
      if (!last || last.kind !== "assistant") return prev;
      return [...prev.slice(0, -1), fn(last)];
    });

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || busy) return;
      if (text.length > MAX_MESSAGE_LENGTH) {
        setItems((prev) => [...prev, { kind: "notice", id: nextId.current++, reason: "too_long" }]);
        return;
      }
      if (!sessionId.current) sessionId.current = crypto.randomUUID();

      const history = [...itemsRef.current, { kind: "user" as const, id: nextId.current++, text }];
      setItems([...history, { kind: "assistant", id: nextId.current++, parts: [], streaming: true }]);
      setInput("");
      setBusy(true);
      setAnnounce("");
      stickToBottom.current = true;

      const controller = new AbortController();
      abort.current = controller;
      let failure: ErrorReason | null = null;
      let finalText = "";

      try {
        const res = await fetch(assistantEndpoint(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang, sessionId: sessionId.current, messages: toWire(history) }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const data = (await res.json().catch(() => null)) as { error?: ErrorReason } | null;
          failure = data?.error ?? "unavailable";
        } else {
          const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
          let buffer = "";
          let finished = false;
          const handle = (event: StreamEvent) => {
            if (event.type === "text") {
              finalText += event.text;
              updateLast((last) => {
                const parts = [...last.parts];
                const tail = parts.at(-1);
                if (tail?.type === "text") parts[parts.length - 1] = { type: "text", text: tail.text + event.text };
                else parts.push({ type: "text", text: event.text });
                return { ...last, parts };
              });
            } else if (event.type === "offer") {
              updateLast((last) => ({ ...last, parts: [...last.parts, { type: "offer", id: event.id, offer: event.offer, currency: event.currency }] }));
            } else if (event.type === "summary") {
              updateLast((last) => ({ ...last, parts: [...last.parts, { type: "summary", id: event.id, fields: event.fields, sent: false }] }));
            } else if (event.type === "error") {
              failure = event.reason;
              finished = true;
            } else {
              finished = true;
            }
          };
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += value;
            let newline = buffer.indexOf("\n");
            while (newline >= 0) {
              const line = buffer.slice(0, newline).trim();
              buffer = buffer.slice(newline + 1);
              if (line) handle(JSON.parse(line) as StreamEvent);
              newline = buffer.indexOf("\n");
            }
          }
          if (!finished) failure = "unavailable";
        }
      } catch {
        if (controller.signal.aborted) return;
        failure = "unavailable";
      }

      if (abort.current === controller) abort.current = null;
      setBusy(false);

      setItems((prev) => {
        const last = prev.at(-1);
        if (!last || last.kind !== "assistant") return prev;
        // Un refus remplace la réponse commencée ; une panne garde ce qui est arrivé.
        const keep = failure === "refusal" ? [] : last.parts.filter((p) => p.type !== "text" || p.text.trim());
        const done: ChatItem[] = keep.length ? [{ ...last, parts: keep, streaming: false }] : [];
        return [...prev.slice(0, -1), ...done, ...(failure ? [{ kind: "notice" as const, id: nextId.current++, reason: failure }] : [])];
      });
      setAnnounce(failure ? t.errors[failure === "too_long" || failure === "invalid" ? "unavailable" : failure] : clean(finalText));
    },
    [busy, lang, t.errors],
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(input);
  };

  const ask = (text: string) => {
    void send(text);
    // Souris : on rend la main au champ. Au doigt, pas de clavier imposé.
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  };

  const reset = () => {
    abort.current?.abort();
    abort.current = null;
    sessionId.current = "";
    setItems([]);
    setBusy(false);
    setInput("");
    setAnnounce("");
    inputRef.current?.focus();
  };

  const markSent = (id: string) =>
    setItems((prev) =>
      prev.map((item) =>
        item.kind === "assistant" && item.parts.some((p) => p.type === "summary" && p.id === id)
          ? { ...item, parts: item.parts.map((p) => (p.type === "summary" && p.id === id ? { ...p, sent: true } : p)) }
          : item,
      ),
    );

  // Plus de « Laisser mon numéro » une fois la démarche lancée.
  const contactStarted = items.some(
    (i) => (i.kind === "assistant" && i.parts.some((p) => p.type === "summary")) || (i.kind === "user" && i.text === t.leaveContactMessage),
  );
  const last = items.at(-1);
  const showActions = !busy && last?.kind === "assistant";
  const showPlaceholderAnimation = !input && !focused && items.length === 0;

  return (
    <div
      className={cx(
        "flex w-full flex-col overflow-hidden bg-paper-raised text-ink",
        "h-[min(600px,calc(100svh-180px))] min-h-[440px] rounded-surface border border-border-default contrast-more:border-ink shadow-[0_16px_36px_rgb(26_20_10/0.12)]",
        "xl:h-[540px] xl:min-h-0 xl:rounded-none xl:rounded-t-[28px] xl:border-0 xl:shadow-[0_-6px_30px_rgb(0_0_0/0.18)]",
      )}
    >
      <div aria-hidden="true" className="flex shrink-0 justify-center pt-2 pb-1">
        <span className="h-[5px] w-9 rounded-[3px] bg-border-strong" />
      </div>

      <div className="flex shrink-0 items-center gap-2.5 border-b border-border-faint contrast-more:border-ink pt-2 pr-3.5 pb-3 pl-[18px]">
        <Image src="/pro/photos/killian-avatar.webp" alt="" width={34} height={34} className="size-[34px] shrink-0 rounded-full object-cover" />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="font-body text-[15px] leading-[19px] font-semibold">{t.name}</p>
          <p className="font-body text-xs leading-4 text-ink-3">{t.badge}</p>
        </div>
        {items.length > 0 ? (
          <button
            type="button"
            onClick={reset}
            aria-label={t.reset}
            title={t.reset}
            className="press relative flex size-[30px] shrink-0 items-center justify-center rounded-full bg-paper-sunken text-ink-2 before:absolute before:-inset-[7px] hover:bg-paper-inset"
          >
            <CloseIcon />
          </button>
        ) : (
          <span aria-hidden="true" className="size-[30px] shrink-0" />
        )}
      </div>

      <div
        ref={listRef}
        onScroll={onScroll}
        aria-busy={busy}
        className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-[18px] pt-4 pb-3 font-body text-sm text-ink-2"
      >
        <p className="leading-[21px]">{t.greeting}</p>

        {items.length === 0 ? (
          <div role="group" aria-label={t.examplesLabel} className="flex flex-wrap gap-2">
            {t.examples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => ask(example)}
                className="press min-h-10 rounded-pill border border-border-strong contrast-more:border-ink bg-paper px-3.5 py-2 text-left leading-5 text-ink hover:border-ink"
              >
                {example}
              </button>
            ))}
          </div>
        ) : null}

        {items.map((item) => {
          if (item.kind === "user") {
            return (
              <div key={item.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-[18px] rounded-br-[6px] bg-sage-900 px-3.5 py-2.5 leading-5 whitespace-pre-line text-paper [overflow-wrap:anywhere]">
                  {item.text}
                </p>
              </div>
            );
          }
          if (item.kind === "notice") {
            const message = item.reason === "too_long" ? t.errors.tooLong.replace("{max}", String(MAX_MESSAGE_LENGTH)) : t.errors[item.reason === "invalid" ? "unavailable" : item.reason];
            return (
              <div key={item.id} className="flex flex-col gap-2.5 rounded-[14px] bg-ochre-soft px-3.5 py-3 text-sepia">
                <p className="leading-5">{message}</p>
                {item.reason === "limit" || item.reason === "unavailable" || item.reason === "invalid" ? (
                  <ContactActions t={t} bookingHref={bookingHref} whatsappHref={whatsappHref} />
                ) : null}
              </div>
            );
          }
          return (
            <div key={item.id} className="flex flex-col gap-3.5">
              {item.parts.length === 0 && item.streaming ? <TypingDots /> : null}
              {item.parts.map((part, index) => {
                if (part.type === "text") {
                  return (
                    <p key={index} className="leading-[21px] whitespace-pre-line [overflow-wrap:anywhere]">
                      {clean(part.text)}
                    </p>
                  );
                }
                if (part.type === "offer") {
                  const card = cards[part.offer];
                  return (
                    <div key={part.id} className="flex items-center gap-3 rounded-[14px] border border-border-default contrast-more:border-ink bg-paper px-3.5 py-3">
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p className="display text-lg leading-[22px] tracking-[-0.01em] text-ink">{card.name}</p>
                        <p className="text-xs leading-4 text-ink-3">{card.detail}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end text-right">
                        <p className="text-[15px] leading-[19px] font-semibold text-ink">{card.price[part.currency]}</p>
                        <p className="text-xs leading-4 text-ink-3">{card.priceAlt[part.currency]}</p>
                      </div>
                    </div>
                  );
                }
                return (
                  <SummaryCard
                    key={part.id}
                    t={t.summary}
                    part={part}
                    lang={lang}
                    sessionId={sessionId.current}
                    transcript={() => transcriptOf(itemsRef.current)}
                    onSent={() => markSent(part.id)}
                  />
                );
              })}
            </div>
          );
        })}

        {showActions ? (
          <div className="flex flex-wrap gap-2">
            <a href={bookingHref} className="press flex h-10 items-center rounded-pill bg-ink px-3.5 font-semibold text-paper hover:bg-ink-2">
              {t.actions.book}
            </a>
            {!contactStarted ? (
              <button
                type="button"
                onClick={() => ask(t.leaveContactMessage)}
                className="press flex h-10 items-center rounded-pill border border-ink px-3.5 font-semibold text-ink hover:bg-ink/5"
              >
                {t.actions.leaveContact}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {busy ? t.typing : announce}
      </p>

      <form onSubmit={onSubmit} className="flex shrink-0 flex-col gap-1.5 pt-2.5 pr-2.5 pb-3 pl-3.5 xl:pb-2">
        <div className="flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            {t.inputLabel}
          </label>
          <div className="relative flex h-[42px] min-w-0 flex-1 items-center rounded-pill bg-paper ring-[1.5px] ring-sage focus-within:ring-ink">
            {showPlaceholderAnimation ? (
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-4 flex items-center font-body text-sm text-ink-2">
                <TypingPlaceholder texts={t.examples} />
              </span>
            ) : null}
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder={showPlaceholderAnimation ? "" : t.placeholder}
              autoComplete="off"
              enterKeyHint="send"
              aria-describedby={privacyId}
              className="h-full w-full min-w-0 rounded-pill bg-transparent px-4 font-body text-base text-ink outline-none placeholder:text-ink-3 md:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={t.send}
            className="press flex size-[42px] shrink-0 items-center justify-center rounded-full bg-sage-900 text-paper hover:bg-forest disabled:cursor-not-allowed disabled:opacity-55"
          >
            <SendIcon />
          </button>
        </div>
        <p id={privacyId} className="px-1 font-body text-[11px] leading-[14px] text-ink-3">
          {t.privacy}
        </p>
      </form>

      <div aria-hidden="true" className="hidden shrink-0 justify-center pt-1 pb-2 xl:flex">
        <span className="h-[5px] w-[124px] rounded-[3px] bg-ink" />
      </div>
    </div>
  );
}

function ContactActions({ t, bookingHref, whatsappHref }: Pick<Props, "t" | "bookingHref" | "whatsappHref">) {
  return (
    <div className="flex flex-wrap gap-2">
      <a href={bookingHref} className="press flex h-10 items-center rounded-pill bg-ink px-3.5 font-semibold text-paper hover:bg-ink-2">
        {t.actions.book}
      </a>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener"
        className="press flex h-10 items-center gap-1.5 rounded-pill border border-sepia px-3.5 font-semibold text-sepia hover:bg-sepia/5"
      >
        <WhatsAppIcon size={16} />
        {t.actions.whatsapp}
      </a>
    </div>
  );
}

function TypingDots() {
  return (
    <span aria-hidden="true" className="flex h-[21px] items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{ animationDelay: `${i * 160}ms` }}
          className="size-1.5 rounded-full bg-ink-3 motion-safe:animate-[pro-dot_1.1s_ease-in-out_infinite]"
        />
      ))}
    </span>
  );
}

/* ── Fiche récapitulative ─────────────────────────────────────── */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function SummaryCard({
  t,
  part,
  lang,
  sessionId,
  transcript,
  onSent,
}: {
  t: AssistantContent["summary"];
  part: Extract<AssistantPart, { type: "summary" }>;
  lang: "fr" | "en";
  sessionId: string;
  transcript: () => SummaryRequest["transcript"];
  onSent: () => void;
}) {
  const [fields, setFields] = useState<SummaryFields>(part.fields);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [error, setError] = useState("");
  const honeypot = useRef<HTMLInputElement>(null);
  const uid = useId();
  const titleId = `${uid}-title`;
  const errorId = `${uid}-error`;

  if (part.sent) {
    return (
      <div role="status" className="rounded-[14px] border border-border-default contrast-more:border-ink bg-paper px-3.5 py-3 text-ink">
        <p className="font-semibold leading-5">{t.sent}</p>
      </div>
    );
  }

  const set = (key: keyof SummaryFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setFields((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const f = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.trim()])) as unknown as SummaryFields;
    if (!f.name || !f.need || (!f.phone && !f.email)) return setError(t.errors.missing);
    if (f.email && !EMAIL.test(f.email)) return setError(t.errors.email);
    if (!consent) return setError(t.errors.consent);

    setError("");
    setStatus("sending");
    try {
      const body: SummaryRequest = {
        lang,
        sessionId,
        fields: f,
        consent: true,
        transcript: transcript(),
        website: honeypot.current?.value ?? "",
      };
      const res = await fetch(assistantEndpoint("/summary"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) return onSent();
      setError(res.status === 429 ? t.errors.limit : t.errors.failed);
    } catch {
      setError(t.errors.failed);
    }
    setStatus("error");
  };

  const fieldClass =
    "w-full min-w-0 rounded-[10px] border border-border-strong contrast-more:border-ink bg-paper-raised px-3 font-body text-base text-ink outline-none focus:border-ink md:text-sm";

  const input = (key: "name" | "company" | "phone" | "email", type: string, autoComplete: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-xs leading-4 text-ink-3">{t.fields[key]}</span>
      <input
        type={type}
        value={fields[key]}
        onChange={set(key)}
        maxLength={SUMMARY_LIMITS[key]}
        autoComplete={autoComplete}
        className={cx(fieldClass, "h-11")}
      />
    </label>
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby={titleId}
      aria-describedby={error ? errorId : undefined}
      className="relative flex flex-col gap-3 rounded-[14px] border border-border-default contrast-more:border-ink bg-paper px-3.5 py-3.5 text-ink-2"
    >
      <div className="flex flex-col gap-0.5">
        <p id={titleId} className="display text-lg leading-[22px] tracking-[-0.01em] text-ink">
          {t.title}
        </p>
        <p className="text-xs leading-4 text-ink-3">{t.intro}</p>
      </div>

      {input("name", "text", "name")}
      {input("company", "text", "organization")}
      <div className="flex flex-col gap-3">
        {input("phone", "tel", "tel")}
        {input("email", "email", "email")}
      </div>
      <p className="-mt-1.5 text-xs leading-4 text-ink-3">{t.contactHint}</p>
      <label className="flex flex-col gap-1">
        <span className="text-xs leading-4 text-ink-3">{t.fields.need}</span>
        <textarea
          value={fields.need}
          onChange={set("need")}
          maxLength={SUMMARY_LIMITS.need}
          rows={3}
          className={cx(fieldClass, "resize-none py-2.5 leading-5")}
        />
      </label>

      {/* Champ piège pour les robots : invisible, hors du parcours clavier. */}
      <div aria-hidden="true" className="pointer-events-none absolute top-0 left-0 size-px overflow-hidden opacity-0">
        <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-[17px] text-ink-2">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-[18px] shrink-0 accent-sage-900" />
        <span>{t.consent}</span>
      </label>

      {error ? (
        <p id={errorId} role="alert" className="text-xs leading-4 font-semibold text-sepia">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "sending"}
        className="press flex h-11 items-center justify-center rounded-pill bg-ink px-4 font-semibold text-paper hover:bg-ink-2 disabled:opacity-60"
      >
        {status === "sending" ? t.sending : t.send}
      </button>
    </form>
  );
}
