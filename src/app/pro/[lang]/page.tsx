import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { RevealObserver } from "@/components/pro/motion/RevealObserver";
import { BarreFixeMobile } from "@/components/pro/sections/BarreFixeMobile";
import { Contact } from "@/components/pro/sections/Contact";
import { Curtain } from "@/components/pro/sections/Curtain";
import { DemoAssistant } from "@/components/pro/sections/DemoAssistant";
import { Faq } from "@/components/pro/sections/Faq";
import { Footer } from "@/components/pro/sections/Footer";
import { Header } from "@/components/pro/sections/Header";
import { Hero } from "@/components/pro/sections/Hero";
import { Offres } from "@/components/pro/sections/Offres";
import { Processus } from "@/components/pro/sections/Processus";
import { QuiJeSuis } from "@/components/pro/sections/QuiJeSuis";
import { Realisations } from "@/components/pro/sections/Realisations";
import { ToutResteAVous } from "@/components/pro/sections/ToutResteAVous";
import { getProContent } from "../content";
import { BOOKING_HREF, PORTFOLIO_URL, PRO_URL, proPath, whatsappHref } from "../urls";

/* Page pro, section par section, dans l'ordre de la maquette
   (docs/dev-page-pro.md §3). Chaque section pose sa déchirure en haut quand
   la couleur change avec la précédente. Mouvement (phase 3) : voir
   src/components/pro/motion/ et src/app/pro/pro-motion.css. */

export default async function ProPage(props: PageProps<"/pro/[lang]">) {
  const { lang } = await props.params;
  if (!hasLocale(lang)) notFound();
  const t = await getProContent(lang);

  /* Données structurées schema.org. Rien d'inventé : ni note, ni avis, ni
     fourchette de prix. L'@id est repris par le portfolio (worksFor). */
  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${PRO_URL}/#korvo`,
    name: "Korvo",
    url: `${PRO_URL}${proPath(lang)}`,
    description: t.meta.description,
    image: `${PRO_URL}/pro/og/${lang}.jpg`,
    email: "killian.boularand@icloud.com",
    telephone: "+33603850349",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Versonnex",
      postalCode: "74150",
      addressRegion: "Haute-Savoie",
      addressCountry: "FR",
    },
    areaServed: [
      { "@type": "City", name: "Annecy" },
      { "@type": "AdministrativeArea", name: "Haute-Savoie" },
      { "@type": "City", name: "Genève" },
    ],
    availableLanguage: ["fr", "en"],
    founder: {
      "@type": "Person",
      name: "Killian Boularand",
      url: PORTFOLIO_URL,
    },
  };

  return (
    <div className="relative overflow-x-clip">
      {/* Lien d'évitement : invisible, il apparaît au premier Tab. */}
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:font-body focus:text-[15px] focus:font-semibold focus:text-paper"
      >
        {t.header.skipLink}
      </a>
      <Header lang={lang} t={t.header} />
      {/* z-10 : le contenu glisse par-dessus le pied de page (rideau). */}
      <main id="contenu" tabIndex={-1} className="relative z-10 outline-none">
        <Hero t={t.hero} />
        <Offres t={t.offers} />
        <Realisations t={t.work} />
        <DemoAssistant
          t={t.demo}
          offers={t.offers}
          lang={lang}
          bookingHref={BOOKING_HREF}
          whatsappHref={whatsappHref(t.contact.prefill.whatsapp)}
        />
        <ToutResteAVous t={t.keys} />
        <Processus t={t.process} ctaHref={BOOKING_HREF} />
        <QuiJeSuis t={t.about} ctaHref={BOOKING_HREF} />
        <Faq t={t.faq} ctaHref={BOOKING_HREF} />
        <Contact t={t.contact} lang={lang} />
      </main>
      <Curtain>
        <Footer lang={lang} t={t.footer} />
      </Curtain>
      <BarreFixeMobile t={t.mobileBar} whatsappHref={whatsappHref(t.contact.prefill.whatsapp)} />
      <RevealObserver />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
