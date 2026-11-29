"use client";

import { useTranslations } from "next-intl";

/**
 * Libellé d'un type de produit ou d'ingrédient de plan (Weapon, Mod, Resource,
 * CharAccessory, IronTicket), traduit d'après les onglets de la forge du jeu.
 * Un type inconnu reste affiché tel quel.
 */
export function useDraftTypeLabel(): (type: string) => string {
  const t = useTranslations("draftTypes");
  return (type: string) => (t.has(type) ? t(type) : type);
}
