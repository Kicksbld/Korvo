import "server-only";
import { Resend } from "resend";
import type { SummaryRequest } from "./protocol";

/* Envoi de la fiche validée par le visiteur à Killian (Resend, domaine
   d'envoi notif.korvo-studio.fr, région Irlande). « Répondre » dans le
   mail écrit directement au visiteur s'il a laissé un e-mail.
   Rien n'est stocké : le mail est la seule trace de la demande. */

const FROM = "Assistant Korvo <assistant@notif.korvo-studio.fr>";
const TO = "killian.boularand@icloud.com";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendSummary({ lang, fields, transcript }: SummaryRequest): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("[assistant] RESEND_API_KEY manquante");
    return false;
  }

  const rows: Array<[string, string]> = [
    ["Nom", fields.name],
    ["Entreprise", fields.company || "—"],
    ["Téléphone", fields.phone || "—"],
    ["E-mail", fields.email || "—"],
    ["Langue de la page", lang === "fr" ? "français" : "anglais"],
  ];
  const conversation = transcript.map((l) => `${l.role === "user" ? "Visiteur" : "Assistant"} : ${l.text}`);

  const text = [
    "Nouvelle demande via l'assistant de pro.korvo-studio.fr",
    "",
    ...rows.map(([k, v]) => `${k} : ${v}`),
    "",
    "Besoin :",
    fields.need,
    "",
    "— Échange avec l'assistant —",
    ...conversation,
  ].join("\n");

  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#33322e;max-width:620px">
<p style="margin:0 0 16px">Nouvelle demande via l'assistant de <strong>pro.korvo-studio.fr</strong></p>
<table style="border-collapse:collapse;margin:0 0 16px">${rows
    .map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:#6f6d66">${k}</td><td style="padding:2px 0">${escapeHtml(v)}</td></tr>`)
    .join("")}</table>
<p style="margin:0 0 4px;color:#6f6d66">Besoin</p>
<p style="margin:0 0 20px;white-space:pre-line">${escapeHtml(fields.need)}</p>
<p style="margin:0 0 8px;color:#6f6d66">Échange avec l'assistant</p>
${transcript
  .map(
    (l) =>
      `<p style="margin:0 0 8px;white-space:pre-line"><strong>${l.role === "user" ? "Visiteur" : "Assistant"}</strong> : ${escapeHtml(l.text)}</p>`,
  )
  .join("\n")}
</div>`;

  try {
    const { error } = await new Resend(key).emails.send({
      from: FROM,
      to: [TO],
      replyTo: fields.email || undefined,
      subject: `Nouvelle demande : ${fields.name}${fields.company ? ` (${fields.company})` : ""}`.slice(0, 150),
      text,
      html,
    });
    if (error) {
      console.error("[assistant] envoi refusé", error.name);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[assistant] envoi impossible", error instanceof Error ? error.message : error);
    return false;
  }
}
