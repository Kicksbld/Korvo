# Devis signés en ligne — contexte de reprise

> **Rôle de ce document :** reprendre dans une **nouvelle conversation** (autre ordi, autre compte Claude) la session de cadrage du 30/11/2026 sur la signature de devis dans Korvo. Tout ce qui a été décidé, vérifié et reste ouvert est ici. Rien n'a encore été codé.
> **Statut :** cadrage en cours (méthode « grilling » : questions par rounds, chaque question a une réponse recommandée). Objectif final : **spec → plan → tickets**.

---

## 1. Point de départ

- Aujourd'hui, Killian fait ses devis **à la main dans Adobe**, les envoie en PDF, le client les signe de son côté.
- Idée initiale : une **page personnalisée par devis** sur son site, où le client lit et signe le devis.
- Piste écartée : **SignuDoc** (github.com/NYLLON-SOFTWARE/signudoc, MIT, Next.js 16 sur Vercel + Neon + Resend + Blob). Raisons : pages de signature **en anglais uniquement**, Vercel Hobby interdit l'usage commercial (→ Vercel Pro 20 $/mois), app surdimensionnée (SSO, SOC 2, 25 signataires) et une seconde app à maintenir. Elle propose pourtant une API + signature intégrée en iframe, utile comme référence.
- Clarification juridique : **aucune loi n'oblige à signer les devis électroniquement**. La réforme concerne la **facturation électronique** :
  - **réception** obligatoire via une plateforme agréée (PA) **depuis le 1/09/2026** (micro-entreprises comprises, même sans TVA) ;
  - **émission** obligatoire **au 1/09/2027** pour les clients professionnels établis en France (clients étrangers/particuliers : e-reporting) ;
  - le portail public (PPF) n'offre plus d'émission/réception gratuite depuis 2024 → il faut une PA privée.
- Pour un devis, une **signature électronique simple** (eIDAS) suffit.

## 2. Profil (Q0 — décidé)

- **Micro-entreprise en France, franchise de TVA** (« TVA non applicable, art. 293 B du CGI »).
- Clients en **France et en Suisse**.

## 3. Choix de l'outil de facturation : Abby

Vérifié sur les pages officielles le 30/11/2026 (à revérifier avant de s'abonner, les offres bougent).

| Abby | Basique 0 € | Start 9 € HT/mois | **Plus 15 € HT/mois** | Premium 33 € |
|---|---|---|---|---|
| Plateforme agréée (émission, réception, e-reporting) | ✅ | ✅ | ✅ | ✅ |
| Factures d'acompte | ❌ | ✅ | ✅ | ✅ |
| Paiement en ligne (Stripe via Abby) | ❌ | 3,4 % + 0,60 € | 1,9 % + 0,50 € | 1,5 % + 0,25 € |
| Signature électronique des devis (Abby) | ❌ | ❌ | 2 / mois | illimité |
| Relances automatiques impayés | ❌ | ❌ | ✅ | ✅ |
| Déclaration + paiement Urssaf | ❌ | ✅ | ✅ | ✅ |
| **API + webhooks + Make** | ❌ | ❌ | ✅ | ✅ |
| Devises étrangères (CHF) | ❌ | ❌ | ❌ | ✅ |

- Promo « CyberMonday −35 % » jusqu'au **~10/12/2026** (Plus → 9,75 € HT/mois).
- Abby est sur la **liste officielle DGFiP des plateformes agréées** (immatriculée le 29/01/2026, vérifié dans le fichier impots.gouv.fr).
- Comparés et écartés : **Indy** (Plus 9 €/mois : PA + e-signature devis sans limite affichée, Urssaf pas clair), **Tiime** (signature devis seulement en Business 24,99 €, Urssaf « bientôt »).
- **CHF :** aucune offre raisonnable ne le gère → recommandation : **devis et factures en euros pour les clients suisses**.

### API Abby (offre Plus minimum, sinon HTTP 402)

- Docs : https://docs.abby.fr (index : https://docs.abby.fr/llms.txt ; SDK Node `@abby-inc/node` ; serveur MCP).
- Base `https://api.abby.fr`, en-tête `Authorization: Bearer <clé>` (clés `suk_…`, créées dans Paramètres > Intégrations).
- Endpoints utiles :
  - créer un client : `POST /contact` ;
  - créer un devis : `POST /v2/billing/estimate/{customerId}` ;
  - **marquer signé** : `PATCH /v2/billing/estimate/{estimateId}/sign` ;
  - **facture d'acompte** : `POST /v2/billing/estimate/{estimateId}/advance` (30 % par défaut sans body) ;
  - facture finale (acompte déduit) : `POST /v2/billing/estimate/{estimateId}/final-invoice` (devis signé requis) ;
  - marquer payé : `POST /v2/accounting-billing/invoice/{id}/reconciliate` et `/advance/{id}/reconciliate` ;
  - PDF : `GET /v2/billing/{billingId}/download` ; envoi mail : `POST /v2/billing/{billingId}/send-by-email`.
- Webhooks (`/v2/webhooks`, signés `whsec_`) : seulement `invoice.paid`, `advance.paid` (+ opportunity/task). **Pas d'événement « devis signé » ni « facture créée ».**
- Guide : https://docs.abby.fr/guides/devis-acompte-facture.md

## 4. Ce qui existe déjà dans Korvo (faits)

- Next.js **16.3** (lire `node_modules/next/dist/docs/` ; `middleware` → `proxy`), React 19, Tailwind v4.
- Page pro sur **`pro.korvo-studio.fr`** via `src/proxy.ts` (réécriture vers `src/app/pro/[lang]`), FR/EN, charte `--pro-*` (`pro-tokens.css`), composants `src/components/pro/`.
- **Resend** déjà en place (`src/app/pro/_assistant/mail.ts`, domaine d'envoi `notif.korvo-studio.fr`, région Irlande).
- **Upstash Redis** (Dublin) pour les limites de requêtes ; fonctions Vercel en `dub1` (`vercel.json`).
- PostHog EU pour la mesure d'audience. **Pas de base de données** aujourd'hui.
- Plans existants : `docs/plans/00-06`, plan de la page pro : `docs/dev-page-pro.md`. Une branche Git par phase (`pro/NN-nom`), commit seulement quand Killian le demande.

## 5. Décisions prises (validées par Killian)

| # | Décision |
|---|---|
| Q1 | Le devis est **fait dans Abby**. Le **PDF Abby est le document officiel** ; Korvo l'importe (via une page d'admin) avec quelques données (client, email, n°, montant, date de validité) et c'est ce PDF exact qui est signé et hashé. |
| Q2 | Sur la page, le client peut **signer**, **refuser (motif optionnel)** ou **poser une question** (envoyée par mail). Pas de négociation en ligne. |
| Q3 | Stockage : **Postgres (Neon via Vercel, région EU)** pour devis et preuves ; **Vercel Blob privé** pour les PDF. Redis reste pour le rate limiting. |
| Q4 | URL : **`pro.korvo-studio.fr/devis/<token>`** (token long, non devinable), pages en `noindex`. |
| Q5 | Une **langue (FR/EN) par devis**, fixée à la création ; montants **en euros**. |
| Q6 | Un seul signataire par devis. *(Le « hors périmètre v1 » initial — acompte, facturation, relances — a été **réouvert** : voir §6.)* |
| Q7 | Signature : case **« Bon pour accord »** + acceptation des conditions, **nom tapé ou signature tracée**, **code à 6 chiffres par e-mail**. Preuve enregistrée : horodatage, IP, navigateur, **SHA-256 du PDF** signé. |

Killian a ensuite demandé d'**inclure dans le plan : acomptes, factures et relances**.

## 6. Questions encore ouvertes (à faire valider en premier demain)

Les réponses recommandées sont après la flèche ; « oui » = accepter la recommandation.

- **Q13 — Comment Korvo et Abby se parlent** *(bloquante, conditionne Q9 et une partie de Q11)* :
  - a) **Abby Plus + API** (~117 €/an en promo, 180 € ensuite) : Korvo = page, signature illimitée, preuve, orchestration. À la signature, Korvo marque le devis signé dans Abby, crée la facture d'acompte et affiche le lien de paiement Abby. Abby gère paiement, relances d'impayés, facture finale, PA. Webhooks `advance.paid` / `invoice.paid` → statuts Korvo.
  - b) **Abby Start sans API** (108 €/an) : tu recopies à la main dans Abby après chaque signature ; paiement Abby à 3,4 % + 0,60 €.
  - c) **Abby Basique (0 €)** : pas de facture d'acompte (problème juridique pour encaisser un acompte d'un pro), Korvo refait paiement (Stripe direct) et relances, factures à la main.
  - ➡️ **a)**, avec un **client API Abby simulé en local** pour développer sans dépendre du compte.
- **Q8 — Qui émet les factures** : ➡️ **Abby seul** (y compris acomptes). Korvo n'émet jamais de facture (une seule suite chronologique de numéros, conformité PA 2027).
- **Q9 — Paiement de l'acompte** (dépend de Q13) : recommandation initiale « Stripe + virement avec QR code SEPA ». Si Q13 = a), à reformuler : **lien de paiement Abby** + virement (IBAN/QR) avec rapprochement via l'API.
- **Q10 — Montant de l'acompte** : ➡️ choisi par devis, **30 % par défaut**, en % ou montant fixe, 0 = pas d'acompte.
- **Q11 — Relances** : ➡️ devis non signé : **J+3, J+7, puis 2 jours avant la fin de validité**, ensuite le lien expire ; désactivables par devis ; s'arrêtent dès que le client agit ; envoyées par une **cron Vercel quotidienne** via Resend, en FR/EN. Relances acompte/factures impayés : **par Abby** si Q13 = a).
- **Q12 — Notifications à Killian** : ➡️ un e-mail par événement (**première** ouverture, signé, refusé, question, acompte payé) + statuts visibles dans l'admin.

### Branches de l'arbre pas encore abordées (rounds suivants)

- Admin : authentification (mot de passe en variable d'env ? passkey ?), écrans (liste, création, détail/historique).
- Contenu et design de la page devis (récap visuel des prestations vs simple PDF intégré ; viewer PDF ; mobile).
- Cycle de vie et statuts d'un devis (brouillon, envoyé, ouvert, signé, refusé, expiré, acompte payé, annulé) ; modifier un devis déjà envoyé = nouvelle version ?
- PDF signé : faut-il produire un PDF « devis + page de certificat de signature » et l'envoyer au client ? Scellement ou simple empreinte ?
- Conservation et RGPD : durée de conservation des preuves, mentions sur la page, droit d'accès.
- Sécurité : expiration du token, limites de tentatives du code e-mail, journal d'audit (chaîné ?).
- Mesure PostHog sur la page devis (oui/non, événements).
- Découpage en phases/branches (`pro/08-…`) et format des tickets.

## 7. Suite prévue

1. Terminer le grilling (Q8–Q13 puis les branches du §6).
2. Écrire la **spec** (`docs/devis-signature-spec.md` ou similaire).
3. Écrire le **plan** par phases, dans le format de `docs/dev-page-pro.md` (objectif, à lire, livrables, hors périmètre, critères de fin, prompt de démarrage).
4. Créer les **tickets** (un par livrable).

## 8. Prompt de reprise (à coller dans la nouvelle conversation)

```
Lis docs/plans/08-devis-signature-contexte.md : c'est le contexte complet d'une session de cadrage
sur la signature de devis dans Korvo (rien n'est codé). Lis aussi AGENTS.md et docs/dev-page-pro.md.
Reprends avec le skill grilling là où on s'est arrêtés : repose-moi d'abord les questions ouvertes du §6
(Q13 en premier, puis Q8 à Q12), puis continue avec les branches non abordées.
Une fois l'arbre de décisions vide et validé par moi : écris la spec, puis le plan par phases,
puis les tickets.
```
