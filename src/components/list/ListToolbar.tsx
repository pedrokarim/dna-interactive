"use client";

import type { ReactNode, SelectHTMLAttributes } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Heart, Search, SlidersHorizontal, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/components/dna/cn";
import { DnaSelect } from "@/components/dna/Select";
import { DnaSwitch } from "@/components/dna/Switch";

// Barre d'outils des listes (personnages, objets, cosmétiques, plans) : une
// ligne pour la recherche, le tri et l'affichage, et les filtres repliés en
// dessous. Les quatre listes l'appellent, on ne la recopie pas.

/** Filtre actif, rappelé en étiquette quand le panneau est fermé. */
export type ActiveFilter = { key: string; label: string; clear: () => void };

const TOOLBAR_SELECT_CLASS = "rounded-sm border border-white/10 bg-ink/60 py-2 pl-3 text-sm text-parch";

const TOOLBAR_BUTTON_CLASS =
  "inline-flex shrink-0 items-center gap-2 rounded-sm border px-3 py-2 text-sm transition-colors";

/** Liste déroulante de la barre (tri) : même hauteur et même chevron que le bouton « Filtres ». */
export function ToolbarSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <DnaSelect wrapClassName="shrink-0" className={TOOLBAR_SELECT_CLASS} {...props} />;
}

/** Liste déroulante d'une rangée du panneau de filtres (série, personnage). */
export function PanelSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <DnaSelect
      wrapClassName="w-full sm:w-64"
      className="rounded-sm border border-white/10 bg-panel py-1 pl-2.5 text-sm text-parch"
      {...props}
    />
  );
}

export function ListToolbar({ children }: { children: ReactNode }) {
  return (
    <section className="border border-line/20 bg-panel/55 p-3 shadow-[0_20px_45px_rgba(0,0,0,0.45)] backdrop-blur-sm md:p-4">
      {children}
    </section>
  );
}

export function ListToolbarRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 md:gap-3">{children}</div>;
}

export function ListSearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex min-w-0 flex-1 basis-56 items-center gap-2 rounded-sm border border-white/10 bg-ink/60 px-3 py-2">
      <Search className="h-4 w-4 shrink-0 text-gold/80" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 text-ellipsis bg-transparent text-sm text-parch outline-none placeholder:text-muted-2"
        placeholder={placeholder}
        aria-label={placeholder}
        title={placeholder}
      />
    </label>
  );
}

/** Interrupteur avec son libellé, à la hauteur des autres contrôles de la barre. */
export function ListSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-sm border border-white/10 bg-ink/60 px-3 py-1.5 text-sm text-parch/85">
      <DnaSwitch checked={checked} onChange={onChange} aria-label={label} />
      <span className="whitespace-nowrap">{label}</span>
    </label>
  );
}

export function FiltersToggleButton({
  open,
  onToggle,
  activeCount,
  panelId,
}: {
  open: boolean;
  onToggle: () => void;
  activeCount: number;
  panelId: string;
}) {
  const tc = useTranslations("common");
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={panelId}
      className={cn(
        TOOLBAR_BUTTON_CLASS,
        open || activeCount > 0
          ? "border-gold/50 text-gold-bright"
          : "border-white/10 text-parch/85 hover:border-gold/40 hover:text-parch",
      )}
    >
      <SlidersHorizontal className="h-4 w-4" />
      {tc("filters")}
      {activeCount > 0 ? (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.7rem] font-semibold text-on-gold">
          {activeCount}
        </span>
      ) : null}
      <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
    </button>
  );
}

/** Compteur de favoris ; avec `href`, il mène à la page des favoris. */
export function FavoritesCount({ count, href }: { count: number; href?: string }) {
  const tc = useTranslations("common");
  const className =
    "inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-crimson/40 bg-crimson/10 px-2.5 py-2 text-sm text-crimson-bright";
  const content = (
    <>
      <Heart className="h-4 w-4" />
      <span className="tabular-nums">{count}</span>
      <span className="sr-only">{tc("favorites")}</span>
    </>
  );
  if (href) {
    return (
      <Link href={href} title={tc("favorites")} className={cn(className, "transition-colors hover:bg-crimson/20")}>
        {content}
      </Link>
    );
  }
  return (
    <span title={tc("favorites")} className={className}>
      {content}
    </span>
  );
}

/** Lien secondaire de la barre (retour à la liste…). */
export function ToolbarLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(TOOLBAR_BUTTON_CLASS, "border-white/10 text-parch/85 hover:border-gold/40 hover:text-parch")}
    >
      {children}
    </Link>
  );
}

/** Rangée du panneau : libellé à gauche, contrôles à droite (empilés sur mobile). */
export function FilterRow({
  label,
  icon,
  className,
  children,
}: {
  label?: string;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3", className)}>
      {label ? (
        <div className="flex shrink-0 items-center gap-2 font-caps text-[0.58rem] uppercase tracking-[0.2em] text-muted sm:w-24">
          {icon}
          {label}
        </div>
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center gap-1">{children}</div>
    </div>
  );
}

/**
 * Filtres repliables : fermé, les filtres actifs restent en étiquettes qu'on
 * retire d'un clic ; ouvert, les rangées de filtres.
 */
export function ListFilters({
  panelId,
  open,
  activeFilters,
  onReset,
  children,
}: {
  panelId: string;
  open: boolean;
  activeFilters: ActiveFilter[];
  onReset: () => void;
  children: ReactNode;
}) {
  const tc = useTranslations("common");

  if (!open) {
    if (activeFilters.length === 0) return null;
    return (
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {activeFilters.map((filter) => (
          <button
            key={filter.key}
            type="button"
            onClick={filter.clear}
            className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-sm border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs text-gold-bright transition-colors hover:border-gold"
            aria-label={`${tc("remove")} ${filter.label}`}
            title={filter.label}
          >
            <span className="truncate">{filter.label}</span>
            <X className="h-3 w-3 shrink-0" />
          </button>
        ))}
        <button
          type="button"
          onClick={onReset}
          className="px-1 text-xs text-muted underline-offset-2 hover:text-parch hover:underline"
        >
          {tc("resetFilters")}
        </button>
      </div>
    );
  }

  return (
    <div id={panelId} className="mt-3 space-y-2 border-t border-white/10 pt-3">
      {children}
      {activeFilters.length > 0 ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="rounded-sm border border-white/10 px-3 py-1 text-xs text-parch/85 transition-colors hover:border-gold/40 hover:text-parch"
          >
            {tc("resetFilters")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
