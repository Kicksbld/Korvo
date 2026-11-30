import Image from "next/image";
import type { ReactNode } from "react";
import type { ProContent } from "@/app/pro/content/types";
import type { Locale } from "@/i18n/config";
import { emailHref, whatsappHref } from "@/app/pro/urls";
import { Container } from "../Container";
import { cx } from "../cx";
import { MailIcon, WhatsAppIcon } from "../icons";
import { Section } from "../Section";
import { TornEdge } from "../TornEdge";
import { Words } from "../Words";
import { BookingCalendar } from "./BookingCalendar";

/* Contact (Figma 207-1085 desktop, 207-1609 mobile) — papier.

   Titre, texte, calendrier de réservation (BookingCalendar) dans la carte de la
   maquette, puis WhatsApp (message prérempli) et e-mail (objet prérempli).
   - ≥ 1280 : texte et contacts à gauche, calendrier (640 px) à droite ;
   - < 1280 : titre, texte, calendrier, contacts (maquette 390). */

type Contact = ProContent["contact"];

/** WhatsApp / e-mail : boutons contour encre (même poids que Button
    « outline »), pour qu'ils se voient à côté du calendrier. */
function ContactLink({
  href,
  icon,
  external,
  children,
}: {
  href: string;
  icon: ReactNode;
  /** Mention « nouvel onglet » : le lien s'ouvre à côté de la page. */
  external?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener" : undefined}
      className={cx(
        "press flex min-h-[52px] items-center justify-center gap-2.5 rounded-pill border-[1.5px] border-ink px-6",
        "font-body text-base leading-5 font-semibold text-ink hover:bg-ink hover:text-paper",
        "w-full md:w-auto md:justify-start",
      )}
    >
      {icon}
      {children}
      {external ? <span className="sr-only"> {external}</span> : null}
    </a>
  );
}

export function Contact({ t, lang }: { t: Contact; lang: Locale }) {
  return (
    <Section id="contact" tone="paper" tear={73} padded={false} aria-labelledby="contact-title" className="pt-[72px] pb-14 md:py-[120px]">
      <Container className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_640px] xl:gap-x-24 xl:gap-y-7">
        <div className="flex flex-col gap-6 xl:col-start-1 xl:row-start-1 xl:gap-7 xl:self-end">
          <h2 data-reveal="title" id="contact-title" className="display-mobile-xl md:display-l">
            <Words lines={t.title} />
          </h2>
          <p className="body-md md:body-lg text-ink-2">
            <span className="md:hidden">{t.textShort}</span>
            <span className="hidden md:inline">{t.text}</span>
          </p>
        </div>

        {/* Carte du calendrier : en-tête de la maquette + Cal.com intégré. */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-border-faint contrast-more:border-ink bg-paper-raised shadow-[0_18px_40px_rgb(26_26_13/0.08)] xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-center">
          <div className="flex items-center gap-3 border-b border-border-faint contrast-more:border-ink px-6 py-[18px]">
            <Image src="/pro/photos/killian-avatar.webp" alt="" width={40} height={40} className="size-10 rounded-full object-cover" />
            <div className="flex flex-col gap-px">
              <p className="body-strong">{t.calendar.title}</p>
              <p className="body-sm text-ink-3">{t.calendar.meta}</p>
            </div>
          </div>
          <BookingCalendar lang={lang} t={{ ...t.calendar, external: t.external }} />
        </div>

        {/* Les deux boutons forment un seul bloc qui ne se coupe jamais : s'il
            n'y a pas la place à côté de la mention, il passe en entier dessous. */}
        <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-x-6 md:gap-y-3 xl:col-start-1 xl:row-start-2 xl:self-start">
          <p className="body-sm text-ink-2">{t.otherLabel}</p>
          <div className="flex flex-col gap-2.5 md:flex-row md:gap-3">
            <ContactLink href={whatsappHref(t.prefill.whatsapp)} external={t.external} icon={<WhatsAppIcon className="shrink-0" />}>
              {t.whatsapp}
            </ContactLink>
            <ContactLink href={emailHref(t.prefill.emailSubject)} icon={<MailIcon className="shrink-0" />}>
              {t.email}
            </ContactLink>
          </div>
        </div>
      </Container>
      {/* Bord déchiré en bas, retourné : il passe par-dessus le pied de page
          (en rideau, voir Curtain) avec son ombre portée vers le bas. */}
      <TornEdge color="var(--pro-paper)" seed={79} className="top-[calc(100%-1px)] bottom-auto! -scale-y-100" />
    </Section>
  );
}
