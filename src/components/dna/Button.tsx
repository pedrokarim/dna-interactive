import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type DnaButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** `gold` = action primaire (liseré doré), `ghost` = secondaire, `danger` = destructif (cramoisi). */
  variant?: "gold" | "ghost" | "danger";
  /**
   * `sm` : bouton d'outil posé à côté d'un titre ou d'autres petits boutons (30 px
   * de haut). La taille se choisit ici : une marge passée dans `className` est
   * écrasée par celle du bouton, `cn` ne fusionnant pas les classes.
   */
  size?: "md" | "sm";
  icon?: ReactNode;
};

/**
 * Bouton du design system, calé sur ceux du jeu : rectangle arrondi, fond
 * sombre, liseré fin, texte sans serif en casse normale. Le primaire a un liseré doré.
 */
export function DnaButton({ variant = "ghost", size = "md", icon, children, className, ...rest }: DnaButtonProps) {
  return (
    <button
      className={cn(
        "dna-shine inline-flex items-center justify-center rounded-md font-sans tracking-wide transition-[transform,color,border-color,background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "gap-1.5 px-3 py-1.5 text-xs" : "gap-2 px-6 py-2.5 text-sm",
        variant === "gold"
          ? "border border-gold bg-gradient-to-b from-gold-deep/40 to-ink/70 text-gold-bright shadow-[inset_0_1px_0_rgba(227,205,149,0.22)] hover:-translate-y-px hover:border-gold-bright hover:text-gold-hover"
          : variant === "danger"
            ? "border border-crimson-bright/60 bg-crimson/15 text-crimson-soft hover:-translate-y-px hover:border-crimson-bright hover:text-[#ffd0c7]"
            : "border border-white/20 bg-gradient-to-b from-panel/70 to-ink/70 text-parch hover:-translate-y-px hover:border-white/45 hover:text-white",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
