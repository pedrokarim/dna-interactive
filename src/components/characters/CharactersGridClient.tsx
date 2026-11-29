"use client";

import { DnaPageMark } from "@/components/dna/PageMark";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Search,
  SlidersHorizontal,
  X,
  ZoomIn,
} from "lucide-react";
import { useAtom } from "jotai";
import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { toGameDataLangCode, toLocale } from "@/i18n/config";
import {
  getCharacterSlug,
  getCharacterTranslation,
} from "@/lib/characters/catalog";
import type { CharacterRecord, CharactersCatalog } from "@/lib/characters/types";
import { resolveCharacterDisplayName } from "@/lib/characters/catalog";
import {
  charactersFavoritesAtom,
  charactersFiltersStorageAtom,
  toggleCharacterFavoriteAtom,
} from "@/lib/store";
import FilterChips from "@/components/list/FilterChips";
import ViewModeToggle from "@/components/list/ViewModeToggle";
import { useListViewMode } from "@/components/list/useListViewMode";
import { DnaCharacterCard } from "@/components/dna/CharacterCard";
import { DnaNewTab } from "@/components/dna/Badges";
import { DnaCornerBrackets } from "@/components/dna/CornerBrackets";
import { useDialogA11y } from "@/components/dna/useDialogA11y";
import { cn } from "@/components/dna/cn";
import { DnaSwitch } from "@/components/dna/Switch";
import { compareByRelease, isCharacterRecent } from "@/lib/characters/new-releases";
import type { ElementKey } from "@/components/dna/elements";

import { useFilterAnalytics } from "@/lib/use-filter-analytics";

type SortMode = "name" | "element" | "rarity";
// « default » vient d'anciens liens et préférences : il vaut désormais « name ».
const SORT_MODE_VALUES = ["name", "element", "rarity", "default"] as const;
const PAGE_SIZE_VALUES = [12, 24, 48] as const;
// 48 : tous les persos tiennent sur une page, sans pagination.
const DEFAULT_PAGE_SIZE = 48;

const ELEMENT_COLORS: Record<string, { border: string; bg: string; text: string }> = {
  Fire: { border: "border-pyro/50", bg: "bg-pyro/15", text: "text-pyro" },
  Water: { border: "border-hydro/50", bg: "bg-hydro/15", text: "text-hydro" },
  Thunder: { border: "border-electro/50", bg: "bg-electro/15", text: "text-electro" },
  Wind: { border: "border-anemo/50", bg: "bg-anemo/15", text: "text-anemo" },
  Light: { border: "border-lumino/50", bg: "bg-lumino/15", text: "text-lumino" },
  Dark: { border: "border-umbro/50", bg: "bg-umbro/15", text: "text-umbro" },
};

const ELEMENT_ICONS: Record<string, string> = {
  Fire: "/assets/items/mods/T_Armory_Fire.png",
  Water: "/assets/items/mods/T_Armory_Water.png",
  Thunder: "/assets/items/mods/T_Armory_Thunder.png",
  Wind: "/assets/items/mods/T_Armory_Wind.png",
  Light: "/assets/items/mods/T_Armory_Light.png",
  Dark: "/assets/items/mods/T_Armory_Dark.png",
};

const RARITY_COLORS: Record<number, { border: string; text: string }> = {
  5: { border: "border-gold/50", text: "text-gold-bright" },
  4: { border: "border-electro/50", text: "text-electro" },
  3: { border: "border-hydro/50", text: "text-hydro" },
};

type CharactersGridClientProps = {
  catalog: CharactersCatalog;
  characters: CharacterRecord[];
};

function isSortMode(value: string): value is SortMode {
  return value === "name" || value === "element" || value === "rarity";
}

function isAllowedPageSize(value: number): value is (typeof PAGE_SIZE_VALUES)[number] {
  return PAGE_SIZE_VALUES.includes(value as (typeof PAGE_SIZE_VALUES)[number]);
}

function buildPaginationItems(currentPage: number, totalPages: number): Array<number | "..."> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const items: Array<number | "..."> = [1];
  let left = Math.max(2, currentPage - 1);
  let right = Math.min(totalPages - 1, currentPage + 1);
  if (currentPage <= 3) {
    left = 2;
    right = 4;
  } else if (currentPage >= totalPages - 2) {
    left = totalPages - 3;
    right = totalPages - 1;
  }
  if (left > 2) items.push("...");
  for (let page = left; page <= right; page += 1) items.push(page);
  if (right < totalPages - 1) items.push("...");
  items.push(totalPages);
  return items;
}

function characterSearchText(
  character: CharacterRecord,
  availableLanguages: string[],
): string {
  const elements = character.elements ?? [character.element];
  const values: string[] = [
    character.internalName,
    ...elements.flatMap((e) => [e.key, e.label]),
    character.camp.key,
    ...character.weaponTags,
    `${character.charId}`,
  ];
  for (const langCode of availableLanguages) {
    const translation = character.translations[langCode];
    if (!translation) continue;
    // resolveCharacterDisplayName remplace les noms-template "{nickname}" par
    // le nom marketing. Sans ça, chercher "Phoxhunter" ne trouverait jamais
    // les protagonistes Umbro.
    const displayName = resolveCharacterDisplayName(character, langCode);
    if (displayName) values.push(displayName);
    if (translation.subtitle) values.push(translation.subtitle);
    if (translation.campName) values.push(translation.campName);
    if (translation.force) values.push(translation.force);
  }
  return values.join(" ").toLowerCase();
}

export default function CharactersGridClient({
  catalog,
  characters,
}: CharactersGridClientProps) {
  const t = useTranslations('characters');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [persistedFilters, setPersistedFilters] = useAtom(charactersFiltersStorageAtom);
  const [favoriteChars] = useAtom(charactersFavoritesAtom);
  const [, toggleFavorite] = useAtom(toggleCharacterFavoriteAtom);
  const [viewMode, setViewMode] = useListViewMode("characters", "simplified");

  // Les fiches suivent la langue du site, avec repli sur l'anglais. Pas de
  // sélecteur de langue ici : il n'existe que pour les Demon Wedges, où
  // comparer les libellés d'une langue à l'autre sert à quelque chose.
  const gameLang = toGameDataLangCode(toLocale(locale));
  const nameFallbacks = useMemo(() => [gameLang, "EN"], [gameLang]);

  const [queryFilters, setQueryFilters] = useQueryStates({
    q: parseAsString,
    element: parseAsString,
    weapon: parseAsString,
    camp: parseAsString,
    sort: parseAsStringLiteral(SORT_MODE_VALUES),
    release: parseAsBoolean,
    size: parseAsInteger,
    page: parseAsInteger,
  });

  const hasUrlFilters =
    queryFilters.q !== null ||
    queryFilters.element !== null ||
    queryFilters.weapon !== null ||
    queryFilters.camp !== null ||
    queryFilters.sort !== null ||
    queryFilters.release !== null ||
    queryFilters.size !== null ||
    queryFilters.page !== null;

  const search = queryFilters.q ?? (hasUrlFilters ? "" : persistedFilters.search ?? "");
  const elementFilter =
    queryFilters.element ?? (hasUrlFilters ? "all" : persistedFilters.elementFilter ?? "all");
  const weaponFilter =
    queryFilters.weapon ?? (hasUrlFilters ? "all" : persistedFilters.weaponFilter ?? "all");
  const campFilter =
    queryFilters.camp ?? (hasUrlFilters ? "all" : persistedFilters.campFilter ?? "all");
  const rawSortMode =
    queryFilters.sort ?? (hasUrlFilters ? "name" : persistedFilters.sortMode ?? "name");
  const sortMode: SortMode = isSortMode(rawSortMode) ? rawSortMode : "name";
  // Par date de sortie, le plus récent d'abord ; coupé, le tri choisi s'applique seul.
  const releaseOrder =
    queryFilters.release ?? (hasUrlFilters ? true : persistedFilters.releaseOrder ?? true);
  // Préférences enregistrées avant le tri par date (sans `releaseOrder`) : leurs
  // 24 par page étaient l'ancien défaut, pas un choix ; on prend le nouveau.
  const legacyPrefs = persistedFilters.releaseOrder === undefined;
  const rawPageSize =
    queryFilters.size ??
    (hasUrlFilters || legacyPrefs ? DEFAULT_PAGE_SIZE : persistedFilters.pageSize ?? DEFAULT_PAGE_SIZE);
  const pageSize = isAllowedPageSize(rawPageSize) ? rawPageSize : DEFAULT_PAGE_SIZE;
  // Panneau des chips (élément, arme, faction) : fermé par défaut, état retenu.
  const filtersOpen = persistedFilters.filtersOpen ?? false;
  const setFiltersOpen = (open: boolean) =>
    setPersistedFilters((prev) => ({ ...prev, filtersOpen: open }));
  const rawCurrentPage =
    queryFilters.page ?? (hasUrlFilters ? 1 : persistedFilters.currentPage ?? 1);
  const currentPage =
    Number.isFinite(rawCurrentPage) && rawCurrentPage > 0 ? rawCurrentPage : 1;

  const [previewPortrait, setPreviewPortrait] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const previewPanelRef = useRef<HTMLDivElement>(null);
  useDialogA11y(previewPanelRef, {
    open: previewPortrait !== null,
    onClose: () => setPreviewPortrait(null),
  });

  const updateQueryFilters = (overrides: {
    q?: string;
    element?: string;
    weapon?: string;
    camp?: string;
    sort?: SortMode;
    release?: boolean;
    size?: number;
    page?: number;
  }): void => {
    const next = {
      q: search,
      element: elementFilter,
      weapon: weaponFilter,
      camp: campFilter,
      sort: sortMode,
      release: releaseOrder,
      size: pageSize,
      page: currentPage,
      ...overrides,
    };
    void setQueryFilters({
      q: next.q,
      element: next.element,
      weapon: next.weapon,
      camp: next.camp,
      sort: next.sort,
      release: next.release,
      size: next.size,
      page: next.page,
    });
  };

  const favoriteCount = useMemo(
    () => characters.filter((c) => favoriteChars.has(c.id)).length,
    [characters, favoriteChars],
  );

  const searchable = useMemo(
    () =>
      characters.map((character) => ({
        character,
        searchText: characterSearchText(character, catalog.availableLanguages),
      })),
    [characters, catalog.availableLanguages],
  );

  const filteredCharacters = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    const filtered = searchable
      .filter(({ character, searchText }) => {
        if (normalizedSearch.length > 0 && !searchText.includes(normalizedSearch)) {
          return false;
        }
        if (
          elementFilter !== "all" &&
          !(character.elements ?? [character.element]).some(
            (e) => e.key === elementFilter,
          )
        ) {
          return false;
        }
        if (weaponFilter !== "all" && !character.weaponTags.includes(weaponFilter)) {
          return false;
        }
        if (campFilter !== "all" && character.camp.key !== campFilter) {
          return false;
        }
        return true;
      })
      .map(({ character }) => character);

    const nameOf = (c: CharacterRecord) =>
      c.translations[gameLang]?.name ?? c.translations.EN?.name ?? c.internalName;

    // Date de sortie d'abord si elle est active, puis le tri choisi, puis le nom :
    // deux persos à égalité restent toujours dans l'ordre alphabétique.
    filtered.sort((a, b) => {
      if (releaseOrder) {
        const byRelease = compareByRelease(a.charId, b.charId);
        if (byRelease !== 0) return byRelease;
      }
      if (sortMode === "element") {
        const cmp = a.element.key.localeCompare(b.element.key);
        if (cmp !== 0) return cmp;
      }
      if (sortMode === "rarity") {
        const cmp = (b.rarity ?? 0) - (a.rarity ?? 0);
        if (cmp !== 0) return cmp;
      }
      return nameOf(a).localeCompare(nameOf(b), locale);
    });

    return filtered;
  }, [search, elementFilter, weaponFilter, campFilter, sortMode, releaseOrder, searchable, gameLang, locale]);

  // On n'envoie pas le terme cherché, seulement le fait qu'il y en ait un.
  useFilterAnalytics(
    "characters",
    {
      search: search.trim().length > 0,
      element: elementFilter,
      weapon: weaponFilter,
      camp: campFilter,
      sort: sortMode,
      release: releaseOrder,
    },
    filteredCharacters.length,
  );

  const totalPages = Math.max(1, Math.ceil(filteredCharacters.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginationItems = useMemo(
    () => buildPaginationItems(safeCurrentPage, totalPages),
    [safeCurrentPage, totalPages],
  );
  const pageStart = (safeCurrentPage - 1) * pageSize;
  const pageEnd = pageStart + pageSize;
  const paginatedCharacters = filteredCharacters.slice(pageStart, pageEnd);

  useEffect(() => {
    if (!hasUrlFilters && !persistedFilters) return;
    const next = {
      search,
      elementFilter,
      weaponFilter,
      campFilter,
      sortMode,
      releaseOrder,
      pageSize,
      currentPage: safeCurrentPage,
    };
    setPersistedFilters((prev) => {
      const isSame =
        prev.search === next.search &&
        prev.elementFilter === next.elementFilter &&
        prev.weaponFilter === next.weaponFilter &&
        prev.campFilter === next.campFilter &&
        prev.sortMode === next.sortMode &&
        prev.releaseOrder === next.releaseOrder &&
        prev.pageSize === next.pageSize &&
        prev.currentPage === next.currentPage;
      if (isSame) return prev;
      // `...prev` garde l'ouverture du panneau de filtres, réglée à part.
      return { ...prev, ...next };
    });
  }, [
    search,
    elementFilter,
    weaponFilter,
    campFilter,
    sortMode,
    releaseOrder,
    pageSize,
    safeCurrentPage,
    hasUrlFilters,
    persistedFilters,
    setPersistedFilters,
  ]);

  useEffect(() => {
    if (currentPage > totalPages) {
      void setQueryFilters({ page: totalPages });
    }
  }, [currentPage, totalPages, setQueryFilters]);

  const resetFilters = () => {
    updateQueryFilters({
      q: "",
      element: "all",
      weapon: "all",
      camp: "all",
      sort: "name",
      release: true,
      size: DEFAULT_PAGE_SIZE,
      page: 1,
    });
  };

  // Filtres actifs, rappelés en étiquettes quand le panneau est fermé.
  const activeFilters = [
    elementFilter !== "all"
      ? {
          key: "element",
          label: catalog.elements.find((el) => el.key === elementFilter)?.label ?? elementFilter,
          clear: () => updateQueryFilters({ element: "all", page: 1 }),
        }
      : null,
    weaponFilter !== "all"
      ? { key: "weapon", label: weaponFilter, clear: () => updateQueryFilters({ weapon: "all", page: 1 }) }
      : null,
    campFilter !== "all"
      ? { key: "camp", label: campFilter, clear: () => updateQueryFilters({ camp: "all", page: 1 }) }
      : null,
  ].filter((f): f is { key: string; label: string; clear: () => void } => f !== null);

  return (
    <div className="space-y-4 md:space-y-8">
      {/* En-tête : repère de page, titre, compteur entre équerres */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <DnaPageMark>{t('headerLabel')}</DnaPageMark>
          <h1 className="mt-1 font-display text-4xl font-semibold text-parch md:text-5xl">
            {t('title')}
          </h1>
          <span aria-hidden className="mt-2 block h-0.5 w-16 bg-gold" />
          <p className="mt-3 max-w-2xl text-sm text-parch/75">{t('description')}</p>
        </div>
        <div className="relative shrink-0 px-5 py-3">
          <DnaCornerBrackets size={16} />
          <div className="flex items-baseline gap-3">
            <span className="font-display text-4xl font-semibold tabular-nums text-parch">
              {filteredCharacters.length}
            </span>
            <span className="font-caps text-[0.55rem] uppercase leading-tight tracking-[0.2em] text-muted">
              {t('headerLabel')}
            </span>
          </div>
        </div>
      </div>

      {/* Barre d'outils : recherche, tri, affichage sur une ligne ; les chips
          (élément, arme, faction) se replient en dessous. */}
      <section className="border border-line/20 bg-panel/55 p-3 shadow-[0_20px_45px_rgba(0,0,0,0.45)] backdrop-blur-sm md:p-4">
        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          <label className="flex min-w-0 flex-1 basis-56 items-center gap-2 rounded-sm border border-white/10 bg-ink/60 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-gold/80" />
            <input
              value={search}
              onChange={(event) => updateQueryFilters({ q: event.target.value, page: 1 })}
              className="min-w-0 flex-1 text-ellipsis bg-transparent text-sm text-parch outline-none placeholder:text-muted-2"
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              title={t('searchPlaceholder')}
            />
          </label>

          <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-sm border border-white/10 bg-ink/60 px-3 py-1.5 text-sm text-parch/85">
            <DnaSwitch
              checked={releaseOrder}
              onChange={(value) => updateQueryFilters({ release: value, page: 1 })}
              aria-label={t('sortByRelease')}
            />
            <span className="whitespace-nowrap">{t('sortByRelease')}</span>
          </label>

          <select
            value={sortMode}
            onChange={(event) => updateQueryFilters({ sort: event.target.value as SortMode, page: 1 })}
            aria-label={tc('sort')}
            className="shrink-0 rounded-sm border border-white/10 bg-ink/60 px-2 py-2 text-sm text-parch"
          >
            <option value="name">{t('sortName')}</option>
            <option value="element">{t('sortElement')}</option>
            <option value="rarity">{t('sortRarity')}</option>
          </select>

          <button
            type="button"
            onClick={() => setFiltersOpen(!filtersOpen)}
            aria-expanded={filtersOpen}
            aria-controls="characters-filter-panel"
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-sm border px-3 py-2 text-sm transition-colors",
              filtersOpen || activeFilters.length > 0
                ? "border-gold/50 text-gold-bright"
                : "border-white/10 text-parch/85 hover:border-gold/40 hover:text-parch",
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {tc('filters')}
            {activeFilters.length > 0 ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.7rem] font-semibold text-on-gold">
                {activeFilters.length}
              </span>
            ) : null}
            <ChevronDown className={cn("h-4 w-4 transition-transform", filtersOpen && "rotate-180")} />
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <ViewModeToggle
              value={viewMode}
              onChange={setViewMode}
              labels={{
                simplified: tc('viewSimplified'),
                list: tc('viewList'),
                detailed: tc('viewDetailed'),
                group: tc('viewMode'),
              }}
            />
            <span
              className="inline-flex items-center gap-1.5 rounded-sm border border-crimson/40 bg-crimson/10 px-2.5 py-2 text-sm text-crimson-bright"
              title={tc('favorites')}
            >
              <Heart className="h-4 w-4" />
              <span className="tabular-nums">{favoriteCount}</span>
              <span className="sr-only">{tc('favorites')}</span>
            </span>
          </div>
        </div>

        {/* Panneau fermé : les filtres actifs restent visibles et se retirent d'un clic. */}
        {!filtersOpen && activeFilters.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={filter.clear}
                className="inline-flex items-center gap-1 rounded-sm border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs text-gold-bright transition-colors hover:border-gold"
                aria-label={`${tc('remove')} ${filter.label}`}
              >
                {filter.label}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="px-1 text-xs text-muted underline-offset-2 hover:text-parch hover:underline"
            >
              {tc('resetFilters')}
            </button>
          </div>
        ) : null}

        {filtersOpen ? (
          <div id="characters-filter-panel" className="mt-3 space-y-2 border-t border-white/10 pt-3">
            <FilterChips
              variant="inline"
              label={t('filterElement')}
              options={catalog.elements.map((el) => ({
                value: el.key,
                label: el.label,
                iconSrc: ELEMENT_ICONS[el.key] ?? null,
              }))}
              value={elementFilter}
              onChange={(value) => updateQueryFilters({ element: value, page: 1 })}
              allLabel={tc('all')}
            />
            <FilterChips
              variant="inline"
              label={t('filterWeapon')}
              options={catalog.weaponTypes.map((wt) => ({ value: wt, label: wt }))}
              value={weaponFilter}
              onChange={(value) => updateQueryFilters({ weapon: value, page: 1 })}
              allLabel={tc('allFeminine')}
            />
            <FilterChips
              variant="inline"
              label={t('filterFaction')}
              options={catalog.camps.map((c) => ({ value: c.key, label: c.key }))}
              value={campFilter}
              onChange={(value) => updateQueryFilters({ camp: value, page: 1 })}
              allLabel={tc('allFeminine')}
            />
            {activeFilters.length > 0 ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-sm border border-white/10 px-3 py-1 text-xs text-parch/85 transition-colors hover:border-gold/40 hover:text-parch"
                >
                  {tc('resetFilters')}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Grid */}
      {filteredCharacters.length === 0 ? (
        <div className="rounded-sm border border-white/10 bg-panel/45 p-6 md:p-10 text-center">
          <p className="text-base md:text-lg text-parch">
            {t('noResults')}
          </p>
          <p className="mt-2 text-sm text-muted">
            {t('noResultsHint')}
          </p>
        </div>
      ) : (
        viewMode === "detailed" ? (
        <section className="grid gap-3 md:gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {paginatedCharacters.map((character) => {
            const lead = getCharacterTranslation(character, gameLang, nameFallbacks);
            const headSrc = character.portraits.head.publicPath;
            const iconSrc = character.portraits.icon.publicPath;
            const isFavorite = favoriteChars.has(character.id);
            const elements = character.elements ?? [character.element];
            const rarityStyle = RARITY_COLORS[character.rarity ?? 0];
            const displayName = lead.name ?? character.internalName;

            return (
              <Link
                key={character.id}
                href={`/characters/${getCharacterSlug(character)}`}
                className={`group relative overflow-hidden border bg-panel/55 transition-all duration-200 hover:-translate-y-0.5 hover:bg-panel/75 ${
                  rarityStyle
                    ? `${rarityStyle.border} hover:border-opacity-70`
                    : "border-white/10 hover:border-gold/40"
                }`}
              >
                <div className="relative aspect-square overflow-hidden bg-ink/80">
                  {headSrc ? (
                    <img
                      src={headSrc}
                      alt={displayName}
                      width={200}
                      height={200}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : iconSrc ? (
                    <div className="flex h-full w-full items-center justify-center p-8">
                      <img
                        src={iconSrc}
                        alt={displayName}
                        width={200}
                        height={200}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <span className="text-4xl font-bold text-muted-2">
                        {character.internalName[0]}
                      </span>
                    </div>
                  )}

                  {elements.length > 0 ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-ink/70 px-2 py-1.5 backdrop-blur-sm">
                      {elements.map((el) => {
                        const icon = ELEMENT_ICONS[el.key];
                        if (!icon) return null;
                        return (
                          <img loading="lazy" decoding="async"
                            key={el.key}
                            src={icon}
                            alt={el.label}
                            width={24}
                            height={24}
                            className="h-6 w-6 object-contain"
                          />
                        );
                      })}
                    </span>
                  ) : null}

                  {character.rarity ? (
                    <span
                      className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-xs font-medium backdrop-blur-sm ${
                        rarityStyle
                          ? `${rarityStyle.border} bg-ink/70 ${rarityStyle.text}`
                          : "border border-white/10 bg-ink/70 text-parch/85"
                      }`}
                    >
                      {"★".repeat(character.rarity)}
                    </span>
                  ) : null}

                  {headSrc ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setPreviewPortrait({ src: headSrc, alt: displayName });
                      }}
                      className="absolute bottom-2 right-2 rounded-full border border-white/10 bg-panel/90 p-1.5 text-parch opacity-0 shadow-sm transition-all hover:border-gold/60 hover:bg-gold/80 hover:text-parch group-hover:opacity-100"
                      aria-label={t('zoomPortrait', { name: displayName })}
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>

                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-lg font-semibold text-parch transition-colors group-hover:text-gold-bright">
                        {displayName}
                      </h3>
                      <p className="truncate text-xs text-muted">
                        {character.weaponTags.join(" / ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleFavorite(character.id);
                      }}
                      aria-label={isFavorite ? t('removeFromFavorites') : t('addToFavorites')}
                      className={`shrink-0 rounded-full p-1.5 transition-colors ${
                        isFavorite
                          ? "text-crimson-bright hover:text-crimson-bright"
                          : "text-muted-2 hover:text-crimson-bright"
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${isFavorite ? "fill-crimson-bright text-crimson-bright" : ""}`}
                      />
                    </button>
                  </div>

                  {lead.subtitle && (
                    <p className="mt-2 truncate text-xs text-muted">{lead.subtitle}</p>
                  )}

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {lead.campName && (
                      <span className="rounded-sm border border-white/10 px-2 py-0.5 text-parch/85">
                        {lead.campName}
                      </span>
                    )}
                    <ChevronRight className="ml-auto mt-0.5 h-3.5 w-3.5 text-muted-2 transition-colors group-hover:text-gold" />
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
        ) : viewMode === "list" ? (
        <ul className="space-y-2">
          {paginatedCharacters.map((character) => {
            const lead = getCharacterTranslation(character, gameLang, nameFallbacks);
            const headSrc = character.portraits.head.publicPath;
            const iconSrc = character.portraits.icon.publicPath;
            const thumbSrc = headSrc ?? iconSrc;
            const isFavorite = favoriteChars.has(character.id);
            const elements = character.elements ?? [character.element];
            const rarityStyle = RARITY_COLORS[character.rarity ?? 0];
            const displayName = lead.name ?? character.internalName;

            return (
              <li key={character.id}>
                <Link
                  href={`/characters/${getCharacterSlug(character)}`}
                  className={`group flex items-center gap-4 border bg-panel/55 p-3 transition-all duration-200 hover:bg-panel/75 ${
                    rarityStyle
                      ? `${rarityStyle.border} hover:border-opacity-70`
                      : "border-white/10 hover:border-gold/40"
                  }`}
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-sm border border-white/10 bg-ink/80">
                    {thumbSrc ? (
                      <img
                        src={thumbSrc}
                        alt={displayName}
                        width={64}
                        height={64}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-muted-2">
                        {character.internalName[0]}
                      </div>
                    )}
                    {elements.length > 0 ? (
                      <span className="absolute -bottom-1 -right-1 inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-ink/90 px-1 py-1">
                        {elements.map((el) => {
                          const icon = ELEMENT_ICONS[el.key];
                          if (!icon) return null;
                          return (
                            <img loading="lazy" decoding="async"
                              key={el.key}
                              src={icon}
                              alt={el.label}
                              width={16}
                              height={16}
                              className="h-4 w-4 object-contain"
                            />
                          );
                        })}
                      </span>
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-display text-lg font-semibold text-parch transition-colors group-hover:text-gold-bright">
                        {displayName}
                      </h3>
                      {character.rarity ? (
                        <span
                          className={`shrink-0 text-xs ${rarityStyle ? rarityStyle.text : "text-parch/85"}`}
                        >
                          {"★".repeat(character.rarity)}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {elements.map((el) => {
                        const style = ELEMENT_COLORS[el.key];
                        const icon = ELEMENT_ICONS[el.key];
                        if (!style) return null;
                        return (
                          <span
                            key={el.key}
                            className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 ${style.border} ${style.bg} ${style.text}`}
                          >
                            {icon ? (
                              <img loading="lazy" decoding="async"
                                src={icon}
                                alt=""
                                aria-hidden="true"
                                width={16}
                                height={16}
                                className="h-4 w-4 object-contain"
                              />
                            ) : null}
                            {el.label}
                          </span>
                        );
                      })}
                      {character.weaponTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-sm border border-white/10 px-2 py-0.5 text-parch/85"
                        >
                          {tag}
                        </span>
                      ))}
                      {lead.campName ? (
                        <span className="rounded-sm border border-white/10 px-2 py-0.5 text-parch/85">
                          {lead.campName}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleFavorite(character.id);
                      }}
                      aria-label={
                        isFavorite ? t('removeFromFavorites') : t('addToFavorites')
                      }
                      className={`rounded-full p-1.5 transition-colors ${
                        isFavorite
                          ? "text-crimson-bright hover:text-crimson-bright"
                          : "text-muted-2 hover:text-crimson-bright"
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${isFavorite ? "fill-crimson-bright text-crimson-bright" : ""}`}
                      />
                    </button>
                    {headSrc ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          setPreviewPortrait({ src: headSrc, alt: displayName });
                        }}
                        className="rounded-full border border-white/10 bg-panel/90 p-1.5 text-parch transition-colors hover:border-gold/60 hover:bg-gold/80 hover:text-parch"
                        aria-label={t('zoomPortrait', { name: displayName })}
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <ChevronRight className="h-4 w-4 text-muted-2 transition-colors group-hover:text-gold" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        ) : (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4 xl:grid-cols-5 2xl:grid-cols-6">
          {paginatedCharacters.map((character, index) => {
            const lead = getCharacterTranslation(character, gameLang, nameFallbacks);
            const headSrc = character.portraits.head.publicPath;
            const iconSrc = character.portraits.icon.publicPath;
            const portrait = character.portraits.gacha.publicPath ?? headSrc ?? iconSrc;
            const isFavorite = favoriteChars.has(character.id);
            const displayName = lead.name ?? character.internalName;

            return (
              <Link
                key={character.id}
                href={`/characters/${getCharacterSlug(character)}`}
                title={displayName}
                className="group/card relative block"
              >
                <DnaCharacterCard
                  name={displayName}
                  subtitle={lead.subtitle ?? undefined}
                  element={character.element.key as ElementKey}
                  elements={(character.elements ?? [character.element]).map((e) => e.key as ElementKey)}
                  rarity={character.rarity ?? 5}
                  topLeft={
                    isCharacterRecent(character.charId) ? (
                      <DnaNewTab>{tc("new")}</DnaNewTab>
                    ) : null
                  }
                  weapons={character.weaponTags}
                  portrait={portrait}
                  // Première rangée (6 colonnes au plus), visible dès l'arrivée.
                  loading={index < 6 ? "eager" : "lazy"}
                  topRight={
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleFavorite(character.id);
                      }}
                      aria-label={isFavorite ? t('removeFromFavorites') : t('addToFavorites')}
                      className={cn(
                        "rounded-full bg-ink/60 p-1 backdrop-blur-sm transition-all",
                        isFavorite
                          ? "text-crimson-bright"
                          : "text-parch/85 opacity-0 hover:text-crimson-bright group-hover/card:opacity-100",
                      )}
                    >
                      <Heart className={cn("h-3.5 w-3.5", isFavorite && "fill-crimson-bright text-crimson-bright")} />
                    </button>
                  }
                >
                  {headSrc ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setPreviewPortrait({ src: headSrc, alt: displayName });
                      }}
                      className="absolute bottom-2 right-2 z-[4] rounded-full border border-white/10 bg-panel/90 p-1 text-parch opacity-0 transition-all hover:border-gold/60 hover:bg-gold/80 hover:text-ink group-hover/card:opacity-100"
                      aria-label={t('zoomPortrait', { name: displayName })}
                    >
                      <ZoomIn className="h-3 w-3" />
                    </button>
                  ) : null}
                </DnaCharacterCard>
              </Link>
            );
          })}
        </section>
        )
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-sm border border-white/10 bg-panel/50 p-3 sm:justify-end">
          <div className="flex flex-wrap items-center justify-end gap-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => updateQueryFilters({ page: 1 })}
                disabled={safeCurrentPage === 1}
                className="rounded-sm border border-white/10 px-2 py-1 text-xs text-parch transition-colors hover:border-gold/40 hover:text-parch disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={tc('paginationFirst')}
              >
                {"<<"}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateQueryFilters({ page: Math.max(1, safeCurrentPage - 1) })
                }
                disabled={safeCurrentPage === 1}
                className="rounded-sm border border-white/10 px-2 py-1 text-xs text-parch transition-colors hover:border-gold/40 hover:text-parch disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={tc('paginationPrevious')}
              >
                {"<"}
              </button>

              {paginationItems.map((page, index) =>
                page === "..." ? (
                  <span
                    key={`ellipsis-${index}`}
                    className="px-1 text-xs text-muted-2"
                    aria-hidden="true"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={`page-${page}`}
                    type="button"
                    onClick={() => updateQueryFilters({ page })}
                    className={`rounded-sm border px-2 py-1 text-xs transition-colors ${
                      page === safeCurrentPage
                        ? "border-gold/70 bg-gold/25 text-gold"
                        : "border-white/10 text-parch hover:border-gold/40 hover:text-parch"
                    }`}
                    aria-label={tc('paginationGoTo', { page })}
                    aria-current={page === safeCurrentPage ? "page" : undefined}
                  >
                    {page}
                  </button>
                ),
              )}

              <button
                type="button"
                onClick={() =>
                  updateQueryFilters({
                    page: Math.min(totalPages, safeCurrentPage + 1),
                  })
                }
                disabled={safeCurrentPage === totalPages}
                className="rounded-sm border border-white/10 px-2 py-1 text-xs text-parch transition-colors hover:border-gold/40 hover:text-parch disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={tc('paginationNext')}
              >
                {">"}
              </button>
              <button
                type="button"
                onClick={() => updateQueryFilters({ page: totalPages })}
                disabled={safeCurrentPage === totalPages}
                className="rounded-sm border border-white/10 px-2 py-1 text-xs text-parch transition-colors hover:border-gold/40 hover:text-parch disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={tc('paginationLast')}
              >
                {">>"}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-[0.18em] text-muted">
                {tc("perPage")}
              </span>
              <select
                value={pageSize}
                onChange={(event) =>
                  updateQueryFilters({
                    size: Number(event.target.value),
                    page: 1,
                  })
                }
                aria-label={tc("perPage")}
                className="rounded-sm border border-white/10 bg-panel px-2 py-1 text-xs text-parch"
              >
                <option value={12}>12</option>
                <option value={24}>24</option>
                <option value={48}>48</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Portrait preview modal */}
      {previewPortrait && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm"
          onClick={() => setPreviewPortrait(null)}
        >
          <div
            ref={previewPanelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={`Apercu du portrait de ${previewPortrait.alt}`}
            className="w-full max-w-md border border-gold/30 bg-panel/95 p-4 shadow-[0_25px_60px_rgba(0,0,0,0.65)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-parch">
                {previewPortrait.alt}
              </p>
              <button
                type="button"
                onClick={() => setPreviewPortrait(null)}
                className="rounded-full p-1 text-parch/85 transition-colors hover:bg-panel hover:text-parch"
                aria-label={tc('close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-center overflow-hidden rounded-sm border border-gold/20 bg-ink/80">
              <img loading="lazy" decoding="async"
                src={previewPortrait.src}
                alt={previewPortrait.alt}
                width={300}
                height={400}
                className="max-h-[70vh] max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
