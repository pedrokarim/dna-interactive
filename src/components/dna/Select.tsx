import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "./cn";

export type DnaSelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  /** `md` (défaut) pour les champs en text-sm, `sm` pour les petits sélecteurs en text-xs. */
  density?: "md" | "sm";
  /**
   * `boxed` (défaut) : le select a sa propre bordure, la flèche est en retrait du bord.
   * `bare` : select sans bordure posé dans une boîte (icône + select), la flèche colle au bord.
   */
  variant?: "boxed" | "bare";
  /** Classes du conteneur : largeur, marges, `shrink-0`. Celles du `select` vont dans `className`. */
  wrapClassName?: string;
};

// Place réservée à droite pour la flèche, en style pour passer devant un `px-*` de l'appelant
// (`cn` ne fusionne pas les classes Tailwind).
const ARROW_SPACE = {
  boxed: { md: "2.25rem", sm: "1.75rem" },
  bare: { md: "1.5rem", sm: "1.25rem" },
} as const;
const ARROW_POSITION = {
  boxed: { md: "right-3 h-4 w-4", sm: "right-2 h-3.5 w-3.5" },
  bare: { md: "right-0 h-4 w-4", sm: "right-0 h-3.5 w-3.5" },
} as const;

/**
 * Liste déroulante du site. La flèche native du navigateur est masquée
 * (`appearance-none`) : sa taille et sa position changent d'un navigateur à
 * l'autre et ne suivent pas la hauteur du champ. On dessine à la place le même
 * chevron que le bouton « Filtres », centré verticalement.
 *
 * Toute liste déroulante passe par ce composant : `src/no-native-select.test.ts`
 * refuse un `<select>` écrit ailleurs.
 */
export function DnaSelect({
  density = "md",
  variant = "boxed",
  wrapClassName,
  className,
  style,
  children,
  ...rest
}: DnaSelectProps) {
  return (
    <span className={cn("relative inline-flex min-w-0 max-w-full items-center", wrapClassName)}>
      <select
        className={cn("w-full min-w-0 cursor-pointer appearance-none truncate disabled:cursor-not-allowed", className)}
        style={{ ...style, paddingRight: ARROW_SPACE[variant][density] }}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-parch/70",
          ARROW_POSITION[variant][density],
        )}
      />
    </span>
  );
}
