"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CAL_PUBLIC_URL } from "@/app/pro/urls";
import type { ProContent } from "@/app/pro/content/types";
import { Button } from "../Button";
import { cx } from "../cx";
import { ChevronLeftIcon, ChevronRightIcon } from "../icons";
import { fetchSlots, openBooking, preloadBooking, type Slots } from "./calcom";

/* Calendrier de réservation de la section Contact, dessiné dans la DA de la
   page (maquette 207-1085) : le mois à gauche, les créneaux du jour choisi
   à droite sur deux colonnes, puis « Confirmer 18:30 → ».

   Les créneaux libres viennent de Cal.com (API publique). À la
   confirmation, le formulaire de Cal.com (nom, e-mail) s'ouvre par-dessus
   la page, directement sur le créneau choisi : c'est lui qui crée le
   rendez-vous et envoie les confirmations.

   Heures affichées dans le fuseau du visiteur (Annecy et Genève : le même).
   Si Cal.com ne répond pas, un lien mène à la page de réservation. */

type Labels = ProContent["contact"]["calendar"] & { external: string };

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Aujourd'hui (AAAA-MM-JJ) dans le fuseau donné. */
function todayIn(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Date « à midi UTC » d'un jour : sans risque de basculer de jour au formatage. */
const noon = (key: string) => new Date(`${key}T12:00:00Z`);

/** Fuseau et date du jour du visiteur : lus côté navigateur seulement
    (null au rendu serveur, pour ne pas créer d'écart à l'hydratation). */
type Env = { timeZone: string; today: string };
let env: Env | null = null;
const getEnv = () => {
  if (!env) {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
    env = { timeZone, today: todayIn(timeZone) };
  }
  return env;
};
const noSubscribe = () => () => {};

export function BookingCalendar({ t, lang }: { t: Labels; lang: string }) {
  const client = useSyncExternalStore(noSubscribe, getEnv, () => null);
  const timeZone = client?.timeZone ?? "Europe/Paris";
  const today = client?.today ?? null;
  const [picked, setPicked] = useState<{ y: number; m: number } | null>(null);
  /** Créneaux par mois (« 2026-11 »), ou "error" si Cal.com n'a pas répondu. */
  const [byMonth, setByMonth] = useState<Record<string, Slots | "error">>({});
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);

  const month = picked ?? (today ? { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 } : null);
  const monthKey = month ? `${month.y}-${pad(month.m + 1)}` : "";
  const entry = byMonth[monthKey];
  const status: "loading" | "ready" | "error" = entry === "error" ? "error" : entry ? "ready" : "loading";
  const slots = entry && entry !== "error" ? entry : null;
  const openDays = slots ? Object.keys(slots).filter((k) => slots[k].length).sort() : [];
  // Jour choisi s'il est libre dans ce mois, sinon le premier jour libre.
  const day = chosenDay && slots?.[chosenDay]?.length ? chosenDay : (openDays[0] ?? null);

  // Créneaux du mois affiché (une seule requête par mois).
  useEffect(() => {
    if (!monthKey || !today || byMonth[monthKey]) return;
    const y = Number(monthKey.slice(0, 4));
    const m = Number(monthKey.slice(5, 7)) - 1;
    const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const first = dayKey(y, m, 1);
    const start = first < today ? today : first;
    const end = dayKey(y, m, lastDay);
    const ctrl = new AbortController();
    fetchSlots(start, end, timeZone, ctrl.signal)
      .then((data) => {
        setByMonth((all) => ({ ...all, [monthKey]: data }));
        // Mois en cours déjà complet : on passe directement au suivant.
        const isFirstView = !picked && monthKey === today.slice(0, 7);
        if (isFirstView && !Object.values(data).some((d) => d.length)) {
          setPicked({ y: m === 11 ? y + 1 : y, m: (m + 1) % 12 });
        }
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        console.error(e);
        setByMonth((all) => ({ ...all, [monthKey]: "error" }));
      });
    return () => ctrl.abort();
  }, [monthKey, today, timeZone, byMonth, picked]);

  const fmt = useMemo(
    () => ({
      month: new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }),
      day: new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
      weekday: new Intl.DateTimeFormat(lang, { weekday: "narrow", timeZone: "UTC" }),
      time: new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", timeZone }),
    }),
    [lang, timeZone],
  );
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  if (!month || !today) return <div className="min-h-[296px]" aria-hidden="true" />;

  const lastDay = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
  // Lundi en premier : 0 = lundi … 6 = dimanche.
  const offset = (new Date(Date.UTC(month.y, month.m, 1)).getUTCDay() + 6) % 7;
  // 5 janvier 2026 est un lundi : sert à écrire les initiales des jours.
  const weekdays = Array.from({ length: 7 }, (_, i) => fmt.weekday.format(new Date(Date.UTC(2026, 0, 5 + i, 12))));
  const isCurrentMonth = `${month.y}-${pad(month.m + 1)}` === today.slice(0, 7);
  const daySlots = day && slots ? (slots[day] ?? []) : [];

  const go = (delta: number) => {
    const m = month.m + delta;
    setPicked({ y: month.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 });
    setSlot(null);
  };

  if (status === "error") {
    return (
      <div className="flex min-h-[296px] flex-col items-center justify-center gap-2 p-6 text-center" role="status">
        <p className="body-sm text-ink-2">{t.fallback}</p>
        <a
          href={CAL_PUBLIC_URL}
          target="_blank"
          rel="noopener"
          className="body-sm font-semibold text-ink underline decoration-from-font underline-offset-2"
        >
          {t.fallbackLink}
          <span className="sr-only"> {t.external}</span>
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-6 p-5 md:grid-cols-2 md:gap-8 md:p-6">
      {/* — Mois — */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="font-body text-[15px] leading-5 font-semibold text-ink" aria-live="polite">
            {cap(fmt.month.format(new Date(Date.UTC(month.y, month.m, 1, 12))))}
          </p>
          <div className="-mr-2 flex">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={isCurrentMonth}
              aria-label={t.prevMonth}
              className="flex size-11 items-center justify-center rounded-full text-ink hover:bg-paper-inset disabled:text-border-strong disabled:hover:bg-transparent md:size-8"
            >
              <ChevronLeftIcon size={16} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t.nextMonth}
              className="flex size-11 items-center justify-center rounded-full text-ink hover:bg-paper-inset md:size-8"
            >
              <ChevronRightIcon size={16} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 justify-items-center gap-y-1 md:gap-y-0.5">
          {weekdays.map((w, i) => (
            <span key={i} aria-hidden="true" className="pb-1 font-body text-[11px] leading-4 font-semibold text-ink-3">
              {w.toUpperCase()}
            </span>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={`x${i}`} aria-hidden="true" className="size-10 md:size-7" />
          ))}
          {Array.from({ length: lastDay }, (_, i) => {
            const key = dayKey(month.y, month.m, i + 1);
            const open = status === "ready" && !!slots?.[key]?.length;
            const selected = key === day;
            return (
              <button
                key={key}
                type="button"
                disabled={!open}
                aria-pressed={selected}
                aria-label={cap(fmt.day.format(noon(key)))}
                onClick={() => {
                  setChosenDay(key);
                  setSlot(null);
                }}
                className={cx(
                  "flex size-10 items-center justify-center rounded-full font-body text-[13px] leading-4 tabular-nums md:size-7",
                  selected
                    ? "bg-ink font-semibold text-paper"
                    : open
                      ? "bg-paper-inset font-semibold text-ink hover:bg-border-default"
                      : "text-ink-3",
                )}
              >
                {i + 1}
              </button>
            );
          })}
          {/* Toujours 6 semaines affichées : la carte garde la même hauteur d'un mois à l'autre. */}
          {Array.from({ length: 42 - offset - lastDay }, (_, i) => (
            <span key={`y${i}`} aria-hidden="true" className="size-10 md:size-7" />
          ))}
        </div>
      </div>

      {/* — Créneaux du jour — */}
      <div className="flex flex-col gap-3">
        <p className="font-body text-[15px] leading-5 font-semibold text-ink md:min-h-8 md:leading-8" aria-live="polite">
          {status === "loading" ? t.loading : day ? cap(fmt.day.format(noon(day))) : t.noSlots}
        </p>
        {/* Hauteur fixe (défilement au-delà) : rien ne bouge pendant le chargement ni d'un jour à l'autre. */}
        <div className="grid h-[200px] grid-cols-2 content-start gap-2 overflow-y-auto md:h-[176px]">
          {daySlots.map((s) => {
            const selected = s === slot;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setSlot(s);
                  preloadBooking();
                }}
                className={cx(
                  "press h-11 rounded-[10px] border font-body text-sm leading-4 font-semibold tabular-nums md:h-10",
                  selected
                    ? "border-ink bg-ink text-paper"
                    : "border-border-default contrast-more:border-ink bg-paper-raised text-ink hover:border-ink",
                )}
              >
                {fmt.time.format(new Date(s))}
              </button>
            );
          })}
        </div>
        <Button
          type="button"
          disabled={!slot}
          onClick={() => day && slot && openBooking(day, slot, timeZone)}
          className="mt-auto h-11 w-full disabled:pointer-events-none disabled:opacity-40"
        >
          {slot ? `${t.confirm} ${fmt.time.format(new Date(slot))}` : t.chooseSlot}
        </Button>
      </div>
    </div>
  );
}
