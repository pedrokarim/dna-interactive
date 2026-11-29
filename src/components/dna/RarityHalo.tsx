import { cn } from "./cn";
import { rarityAttr, toRarityLevel } from "./rarity";

/**
 * Halo rond derrière l'icône d'un objet : sa couleur dit la rareté (gris 1★ à
 * or 5★, rouge pour la calamité). Le cadre autour de l'icône (case de Demon
 * Wedge, médaillon) garde sa propre couleur d'élément. Le parent doit être
 * positionné et l'icône passer devant (`relative`). Rien n'est dessiné sans rareté.
 */
export function DnaRarityHalo({ rarity, className }: { rarity: number | null | undefined; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-rarity={rarityAttr(toRarityLevel(rarity))}
      className={cn("dna-rarity-halo absolute rounded-full", className)}
    />
  );
}
