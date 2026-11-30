import type { Locale } from "@/i18n/config";

/* Textes de la page « Mentions légales » de la page pro.

   Tenus à part des dictionnaires de la page (fr.ts / en.ts) : ils ne servent
   qu'ici et se relisent mieux d'un bloc. Rien d'inventé : chaque information
   vient de l'avis de situation INSEE de Killian ou de la configuration réelle
   du site (hébergeur, services utilisés par l'assistant et le calendrier). */

export type LegalBlock = { title: string; paragraphs: string[] };

export type LegalContent = {
  meta: { title: string; description: string };
  back: string;
  title: string;
  updated: string;
  blocks: LegalBlock[];
};

const EDITOR = {
  name: "Killian Boularand",
  address: "Impasse du Semnoz, 74150 Versonnex, France",
  siret: "943 258 863 00027",
  email: "killian.boularand@icloud.com",
  phone: "+33 6 03 85 03 49",
};

const HOST = "Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (vercel.com).";
const HOST_EN = "Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, United States (vercel.com).";

const fr: LegalContent = {
  meta: {
    title: "Mentions légales · Korvo",
    description: "Éditeur, hébergeur et données personnelles de pro.korvo-studio.fr.",
  },
  back: "Retour à l'accueil",
  title: "Mentions légales",
  updated: "Mises à jour le 30 novembre 2026.",
  blocks: [
    {
      title: "Éditeur du site",
      paragraphs: [
        `${EDITOR.name}, entrepreneur individuel. Korvo est le nom sous lequel il présente son travail, pas une société ni un nom commercial.`,
        `Adresse : ${EDITOR.address}.`,
        `SIRET : ${EDITOR.siret}. TVA non applicable, art. 293 B du CGI.`,
        `E-mail : ${EDITOR.email}. Téléphone : ${EDITOR.phone}.`,
        `Directeur de la publication : ${EDITOR.name}.`,
      ],
    },
    {
      title: "Hébergement",
      paragraphs: [
        `Le site est hébergé par ${HOST}`,
        "Les fonctions du serveur (assistant, envoi des fiches) tournent dans la région de Dublin, en Irlande.",
      ],
    },
    {
      title: "Propriété intellectuelle",
      paragraphs: [
        "Les textes, photos et illustrations de ce site appartiennent à Killian Boularand. Merci de demander avant de les reprendre.",
        "Les noms et captures des réalisations présentées restent la propriété de leurs détenteurs respectifs.",
      ],
    },
    {
      title: "Vos données personnelles",
      paragraphs: [
        "Ce site n'utilise ni publicité, ni cookie de suivi. Il mesure son audience de façon anonyme avec PostHog (serveurs dans l'Union européenne) : pages vues, provenance de la visite et clics sur les boutons de contact. Rien n'est déposé sur votre appareil, votre adresse IP n'est pas conservée et aucune visite n'est rattachée à une personne.",
        "Assistant IA : vos messages sont transmis à Anthropic, qui fournit le modèle, seulement pour vous répondre. Le site ne garde pas la conversation. Pour limiter les abus, une empreinte de votre adresse IP (jamais l'adresse elle-même) sert de compteur temporaire chez Upstash, en Irlande, et s'efface d'elle-même en 48 heures au plus.",
        "Fiche envoyée à Killian : si vous cochez la case et l'envoyez, vos coordonnées, votre besoin et l'échange lui parviennent par e-mail, via Resend (serveurs en Irlande). Il les utilise uniquement pour vous recontacter.",
        "Prise de rendez-vous : le calendrier est fourni par Cal.com. Les informations saisies lors d'une réservation (nom, e-mail, message) servent à organiser l'appel.",
        `Vous pouvez demander à consulter, corriger ou supprimer vos données à tout moment en écrivant à ${EDITOR.email}. Vous pouvez aussi saisir la CNIL (France) ou le PFPDT (Suisse).`,
      ],
    },
  ],
};

const en: LegalContent = {
  meta: {
    title: "Legal notice · Korvo",
    description: "Publisher, hosting and personal data for pro.korvo-studio.fr.",
  },
  back: "Back to the home page",
  title: "Legal notice",
  updated: "Last updated on November 30, 2026.",
  blocks: [
    {
      title: "Publisher",
      paragraphs: [
        `${EDITOR.name}, sole trader (entrepreneur individuel). Korvo is the name he presents his work under; it is not a company or a registered trade name.`,
        `Address: ${EDITOR.address}.`,
        `SIRET: ${EDITOR.siret}. VAT not applicable, art. 293 B of the French tax code (CGI).`,
        `Email: ${EDITOR.email}. Phone: ${EDITOR.phone}.`,
        `Publication director: ${EDITOR.name}.`,
      ],
    },
    {
      title: "Hosting",
      paragraphs: [
        `This site is hosted by ${HOST_EN}`,
        "The server functions (assistant, sending the summary) run in the Dublin region, Ireland.",
      ],
    },
    {
      title: "Intellectual property",
      paragraphs: [
        "The texts, photos and illustrations on this site belong to Killian Boularand. Please ask before reusing them.",
        "The names and screenshots of the projects shown remain the property of their respective owners.",
      ],
    },
    {
      title: "Your personal data",
      paragraphs: [
        "This site uses no advertising and no tracking cookies. It measures its audience anonymously with PostHog (servers in the European Union): pages viewed, where the visit came from, and clicks on the contact buttons. Nothing is stored on your device, your IP address is not kept, and no visit is linked to a person.",
        "AI assistant: your messages are sent to Anthropic, which provides the model, only to answer you. The site does not keep the conversation. To prevent abuse, a fingerprint of your IP address (never the address itself) is used as a temporary counter at Upstash, in Ireland, and deletes itself within 48 hours.",
        "Summary sent to Killian: if you tick the box and send it, your contact details, your request and the conversation reach him by email, through Resend (servers in Ireland). He uses them only to get back to you.",
        "Booking: the calendar is provided by Cal.com. The information you enter when booking (name, email, message) is used to arrange the call.",
        `You can ask to see, correct or delete your data at any time by writing to ${EDITOR.email}. You can also contact the CNIL (France) or the FDPIC (Switzerland).`,
      ],
    },
  ],
};

export const getLegalContent = (lang: Locale): LegalContent => (lang === "en" ? en : fr);
