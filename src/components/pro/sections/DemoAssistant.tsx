import Image from "next/image";
import { buildOfferCards } from "@/app/pro/_assistant/offers";
import type { ProContent } from "@/app/pro/content/types";
import { Container } from "../Container";
import { cx } from "../cx";
import { CheckIcon } from "../icons";
import { Section } from "../Section";
import { Words } from "../Words";
import { AssistantChat } from "./AssistantChat";

/* Démo assistant (Figma 207-750 desktop, 207-1354 mobile) — papier.

   Phase 5 : l'assistant est réel (AssistantChat, routes dans
   src/app/pro/api/assistant/). L'étiquette « Démo · assistant IA » reste
   toujours visible dans l'en-tête du volet.

   - ≥ 1280 : texte | téléphone (21:47, volet ouvert sur la page) | « Ce qu'il fait ».
     La conversation vit dans le téléphone, sans agrandissement.
   - < 1280 : texte, puis le volet seul (maquette 390), puis la liste (≥ 768).
   Un seul volet dans le DOM : l'habillage téléphone n'existe qu'en xl:. */

type Demo = ProContent["demo"];

interface Props {
  t: Demo;
  offers: ProContent["offers"];
  lang: "fr" | "en";
  bookingHref: string;
  whatsappHref: string;
}

function Features({ t, className }: { t: Demo; className?: string }) {
  return (
    <div className={cx("flex flex-col gap-3.5", className)}>
      <h3 className="ui-small text-sage-700">{t.featuresTitle}</h3>
      <ul className="flex flex-col gap-3.5">
        {t.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5 body-md text-ink-2">
            <CheckIcon className="mt-1.5 shrink-0 text-sage" />
            {feature}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DemoAssistant({ t, offers, lang, bookingHref, whatsappHref }: Props) {
  const cards = buildOfferCards(offers, t.assistant);

  return (
    <Section id="demo" tone="paper" tear={37} aria-labelledby="demo-title">
      <Container className="flex flex-col gap-7 md:gap-12 xl:flex-row xl:items-center xl:justify-center xl:gap-[72px]">
        <div className="flex flex-col gap-5 pt-6 md:pt-0 xl:w-[380px] xl:shrink-0">
          <h2 data-reveal="title" id="demo-title" className="display-mobile-l md:display-m">
            <Words lines={t.title} />
          </h2>
          <p className="body-md hidden max-w-[480px] text-ink-2 md:block">{t.intro}</p>
        </div>

        <figure aria-label={t.figureLabel} className="m-0 w-full md:mx-auto md:max-w-[440px] xl:mx-0 xl:w-auto xl:max-w-none">
          {/* Téléphone réaliste (≥ 1280) : cadre, écran, page Korvo derrière le volet. */}
          <div className="xl:relative xl:h-[740px] xl:w-[360px] xl:shrink-0 xl:overflow-hidden xl:rounded-[58px] xl:border-[2.5px] xl:border-[#6b6963] xl:bg-[#1c1c1f] xl:shadow-[0_40px_70px_rgb(26_20_10/0.25)]">
            <div className="xl:paper-texture xl:absolute xl:top-[7.5px] xl:left-[7.5px] xl:h-[720px] xl:w-[340px] xl:overflow-hidden xl:rounded-[48px] xl:bg-paper">
              <div aria-hidden="true" className="hidden flex-col gap-3.5 px-[22px] pt-16 xl:flex">
                <p className="display text-[15px] leading-[18px] tracking-[-0.01em]">{t.phone.brand}</p>
                <p className="display text-[34px] leading-[38px] tracking-[-0.02em]">{t.phone.title}</p>
                <p className="font-body text-sm leading-5 text-ink-2">{t.phone.text}</p>
              </div>
              <div aria-hidden="true" className="absolute inset-0 hidden bg-[rgb(26_26_20/0.32)] xl:block" />
              <div aria-hidden="true" className="absolute inset-x-0 top-0 hidden h-[50px] items-center justify-between pr-6 pl-[30px] xl:flex">
                <span className="font-body text-[15px] leading-6 font-semibold text-ink">{t.phone.time}</span>
                <Image src="/pro/demo/barre-etat.svg" alt="" width={68} height={12} unoptimized />
              </div>
              <div aria-hidden="true" className="absolute top-[11px] left-[114px] hidden h-8 w-28 rounded-2xl bg-ink xl:block" />
              <div className="xl:absolute xl:inset-x-0 xl:bottom-0">
                <AssistantChat t={t.assistant} cards={cards} lang={lang} bookingHref={bookingHref} whatsappHref={whatsappHref} />
              </div>
            </div>
          </div>
        </figure>

        <Features t={t} className="hidden md:mx-auto md:flex md:w-full md:max-w-[440px] xl:mx-0 xl:w-[300px] xl:shrink-0" />
      </Container>
    </Section>
  );
}
