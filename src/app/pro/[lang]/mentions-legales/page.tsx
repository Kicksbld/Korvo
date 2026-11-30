import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { Container } from "@/components/pro/Container";
import { LangSwitch } from "@/components/pro/LangSwitch";
import { Logo } from "@/components/pro/Logo";
import { TextLink } from "@/components/pro/TextLink";
import { getProContent } from "../../content";
import { getLegalContent } from "../../content/legal";
import { proMetadata } from "../../seo";
import { proPath } from "../../urls";

/* Mentions légales de la page pro (lien « Mentions légales » du pied de page).
   Même papier, mêmes polices ; une simple colonne de lecture. Non indexée :
   rien à y chercher, elle reste accessible depuis chaque page. */

const PATH = "mentions-legales";

export async function generateMetadata(props: PageProps<"/pro/[lang]/mentions-legales">): Promise<Metadata> {
  const { lang } = await props.params;
  if (!hasLocale(lang)) notFound();
  const t = getLegalContent(lang);
  return {
    ...proMetadata({ lang, title: t.meta.title, description: t.meta.description, path: PATH }),
    robots: { index: false, follow: true },
  };
}

export default async function MentionsLegales(props: PageProps<"/pro/[lang]/mentions-legales">) {
  const { lang } = await props.params;
  if (!hasLocale(lang)) notFound();
  const t = getLegalContent(lang);
  const header = (await getProContent(lang)).header;

  return (
    <div className="paper-texture min-h-dvh">
      <header>
        <Container className="flex h-16 items-center justify-between md:h-20">
          <a href={proPath(lang)} data-pro-link aria-label={header.homeLabel} className="flex h-11 items-center">
            <Logo />
          </a>
          <LangSwitch
            current={lang}
            hrefs={{ fr: proPath("fr", PATH), en: proPath("en", PATH) }}
            label={header.langLabel}
            names={header.langNames}
          />
        </Container>
      </header>

      <main>
        <Container className="pt-10 pb-[72px] md:pt-16 md:pb-[120px]">
          <div className="mx-auto flex max-w-[720px] flex-col gap-10 md:gap-14">
            <div className="flex flex-col gap-3">
              <h1 className="display-mobile-l md:display-m text-ink">{t.title}</h1>
              <p className="body-sm text-ink-3">{t.updated}</p>
            </div>

            {t.blocks.map((block) => (
              <section key={block.title} className="flex flex-col gap-3">
                <h2 className="display-mobile-m md:display-xs text-ink">{block.title}</h2>
                {block.paragraphs.map((p) => (
                  <p key={p} className="body-md text-ink-2">
                    {p}
                  </p>
                ))}
              </section>
            ))}

            <div>
              <TextLink href={proPath(lang)} data-pro-link className="-ml-1">
                ← {t.back}
              </TextLink>
            </div>
          </div>
        </Container>
      </main>
    </div>
  );
}
