import { getCosmeticsByCategory, pickText, primaryVisual } from "@/lib/cosmetics/catalog";
import { DYE_CATEGORY_BY_KIND, type DyeKind } from "@/lib/cosmetics/dye-code";

/** Une teinture du jeu, telle que la montre le panneau : nom, icône, fiche. */
export type DyeItemView = { id: number; name: string; icon: string | null; href: string };

/** Une apparence teintable du site, pour envoyer un code vers la bonne fiche. */
export type DyeTargetView = { kind: DyeKind; skinId: number; name: string; icon: string | null; href: string };

/** Les 24 teintures, par ID, dans la langue du site. */
export function getDyeItems(lang: string): Record<number, DyeItemView> {
  return Object.fromEntries(
    getCosmeticsByCategory("dyes").map((item) => [
      item.gameId,
      {
        id: item.gameId,
        name: pickText(item.name, lang) ?? String(item.gameId),
        icon: item.visuals.icon ?? primaryVisual(item.visuals),
        href: `/cosmetics/dyes/${item.id}`,
      },
    ]),
  );
}

/** Toutes les tenues, coiffures et skins d'arme du site. */
export function getDyeTargets(lang: string): DyeTargetView[] {
  return (Object.entries(DYE_CATEGORY_BY_KIND) as [DyeKind, string][]).flatMap(([kind, category]) =>
    getCosmeticsByCategory(category).map((item) => ({
      kind,
      skinId: item.gameId,
      name: pickText(item.name, lang) ?? String(item.gameId),
      icon: item.visuals.icon ?? primaryVisual(item.visuals),
      href: `/cosmetics/${category}/${item.id}`,
    })),
  );
}
