import type { Currency, Offer, Price, ProContent } from "../content/types";
import type { OfferKey } from "./protocol";

/* Correspondance entre les offres que l'assistant peut citer et la grille
   de la section Offres. Les prix des cartes viennent d'ici, jamais du
   modèle : une carte ne peut pas afficher un prix hors grille. */

export interface OfferCard {
  name: string;
  detail: string;
  /** Prix principal, déjà précédé de « dès ». */
  price: Price;
  /** Prix dans l'autre devise, avec la ville (« 2 000 CHF à Genève »). */
  priceAlt: Price;
}

export type OfferCards = Record<OfferKey, OfferCard>;

export function offerSource(offers: ProContent["offers"], key: OfferKey): Offer | ProContent["offers"]["serenity"] {
  switch (key) {
    case "essentiel":
      return offers.groups.site[0];
    case "autonome":
      return offers.groups.site[1];
    case "automatisation":
      return offers.groups.temps[0];
    case "assistant":
      return offers.groups.temps[1];
    case "serenite":
      return offers.serenity;
  }
}

const OTHER: Record<Currency, Currency> = { eur: "chf", chf: "eur" };

export function buildOfferCards(offers: ProContent["offers"], assistant: ProContent["demo"]["assistant"]): OfferCards {
  const card = (key: OfferKey): OfferCard => {
    const source = offerSource(offers, key);
    // Le prix de Sérénité contient déjà « dès … / mois ».
    const withFrom = (c: Currency) => (key === "serenite" ? source.price[c] : `${offers.from} ${source.price[c]}`);
    return {
      name: assistant.cards[key].name,
      detail: assistant.cards[key].detail,
      price: { eur: withFrom("eur"), chf: withFrom("chf") },
      priceAlt: {
        eur: `${withFrom(OTHER.eur)} ${assistant.cityFor[OTHER.eur]}`,
        chf: `${withFrom(OTHER.chf)} ${assistant.cityFor[OTHER.chf]}`,
      },
    };
  };
  return {
    essentiel: card("essentiel"),
    autonome: card("autonome"),
    automatisation: card("automatisation"),
    assistant: card("assistant"),
    serenite: card("serenite"),
  };
}
