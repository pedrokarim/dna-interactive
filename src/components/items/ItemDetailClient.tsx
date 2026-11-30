"use client";

import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { DnaSelect } from "@/components/dna/Select";
import { getUpcomingVersion } from "@/lib/items/upcoming";
import { formatAvailabilityDate, getPendingAvailability } from "@/lib/items/availability";
import { toIntlLocale } from "@/lib/intl-locale";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, Clock, Flame, Heart, Sparkles, Target } from "lucide-react";
import { GlyphIcons } from "@/components/icons/GameGlyph";
import { useAtom } from "jotai";
import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";
import {
  getGenimonVariants,
  getItemTranslation,
  getLanguageLabel,
  normalizeLanguageCodes,
} from "@/lib/items/catalog";
import { getItemSubTypeKey, itemSubTypeLabel } from "@/lib/items/item-subtype";
import type { ItemCategory, ItemRawField, ItemRecord, ItemResolvedAttribute } from "@/lib/items/types";
import type { RelatedDraftRecipe } from "@/lib/items/drafts";
import { resolveDraftTextByLanguage } from "@/lib/items/drafts";
import { itemsFavoritesAtom, toggleItemFavoriteAtom } from "@/lib/store";
import { cn } from "@/components/dna/cn";
import { DnaPanel } from "@/components/dna/Panel";
import type { WeaponUsage } from "@/lib/items/weapon-usage";
import type { GenimonTraitBuild, GenimonTraitTally, GenimonUsage } from "@/lib/items/genimon-usage";
import { TraitTooltip } from "@/components/genimons/TraitTooltip";
import { DnaSegmented } from "@/components/dna/Segmented";
import { DnaSectionLabel } from "@/components/dna/SectionLabel";
import { DnaStatRow } from "@/components/dna/StatRow";
import { DnaStars } from "@/components/dna/RarityStars";
import { DnaRarityHalo } from "@/components/dna/RarityHalo";
import { DnaTag } from "@/components/dna/Tag";
import { DnaItemIcon, ITEM_FALLBACK_ICON } from "@/components/dna/ItemIcon";
import {
  isCalamityWeapon,
  CALAMITY_ACCENT_HEX,
  potentialNodesUnlocked,
  potentialNodesTotal,
} from "@/lib/items/calamity-weapons";
import { rarityAttr } from "@/components/dna/rarity";
import { resolveItemRarity } from "@/lib/items/rarity";
import { ELEMENTS, type ElementKey } from "@/components/dna/elements";
import { DemonWedgeLayout } from "@/components/characters/DemonWedgeLayout";
import { GameCodeCopyButton } from "@/components/game-code/GameCodeCopyButton";
import { weaponGameCode } from "@/lib/community-builds/game-code";
import { WeaponFusionTrack } from "@/components/items/WeaponFusionTrack";
import { CalamityPotentialTree } from "@/components/items/CalamityPotentialTree";
import type { WeaponBuild } from "@/lib/items/weapon-builds";

const GOLD_HEX = "#c2a86a";

/** Teinte hex tirée de l'affinité élémentaire d'un mod (UI_Attr_Fire → pyro…), sinon or. */
function elementHexFromKey(key: string | undefined): string {
  if (!key) return GOLD_HEX;
  const stripped = key.replace(/^UI_Attr_/, "").replace(/_Name$/, "") as ElementKey;
  return ELEMENTS[stripped]?.hex ?? GOLD_HEX;
}

type ItemDetailClientProps = {
  category: ItemCategory;
  item: ItemRecord;
  relatedDrafts?: RelatedDraftRecipe[];
  /** Builds de Demon Wedges de l'arme (armes seulement), il peut y en avoir plusieurs. */
  weaponBuilds?: WeaponBuild[];
  /** Personnages dont un build curé recommande cette arme. */
  weaponUsage?: WeaponUsage[];
  genimonUsage?: GenimonUsage[];
  /** Traits les plus visés sur cette créature, d'après les builds du site. */
  genimonTraitBuild?: GenimonTraitBuild | null;
};

function formatRawFieldValue(value: ItemRawField): string {
  if (Array.isArray(value)) {
    return value.join(", ");
  }
  if (value === null) {
    return "null";
  }
  return `${value}`;
}

function RawFieldsSection({ fieldEntries }: { fieldEntries: [string, ItemRawField][] }) {
  const [open, setOpen] = useState(false);
  const ti = useTranslations('itemDetail');

  return (
    <DnaPanel>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between p-5 text-left"
      >
        <h2 className="font-display text-xl text-parch">{ti('rawFieldsTitle')}</h2>
        <ChevronDown
          className={`h-5 w-5 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="overflow-x-auto border-t border-white/10 px-5 pb-5">
          <table className="min-w-full divide-y divide-white/10 text-left text-sm">
            <thead>
              <tr className="text-muted">
                <th className="py-2 pr-4 font-medium">{ti("fieldColumn")}</th>
                <th className="py-2 font-medium">{ti("valueColumn")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-panel">
              {fieldEntries.map(([field, value]) => (
                <tr key={field}>
                  <td className="whitespace-nowrap py-2 pr-4 text-parch/85">{field}</td>
                  <td className="py-2 text-parch">{formatRawFieldValue(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DnaPanel>
  );
}

function formatDynamicNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return `${value}`;
  }
  const absolute = Math.abs(value);
  if (absolute >= 1000) {
    return Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  }
  if (Number.isInteger(value)) {
    return `${value}`;
  }
  const digits = absolute >= 1 ? 2 : 4;
  return value.toFixed(digits).replace(/\.?0+$/, "");
}

function formatRateValue(rate: number): string {
  return `${formatDynamicNumber(rate * 100)}%`;
}

function normalizeScalingLevels(item: ItemRecord): number[] {
  const fromScaling = item.scaling.availableLevels
    .filter((value) => Number.isInteger(value) && value >= 0)
    .sort((a, b) => a - b);
  if (fromScaling.length > 0) {
    return fromScaling;
  }

  const maxFromStats = typeof item.stats.maxLevel === "number" ? item.stats.maxLevel : 0;
  return Array.from({ length: Math.max(0, maxFromStats) + 1 }, (_, index) => index);
}

function nearestAllowedLevel(value: number, allowed: number[]): number {
  if (allowed.length === 0) {
    return 0;
  }
  if (allowed.includes(value)) {
    return value;
  }

  let nearest = allowed[0];
  let distance = Math.abs(allowed[0] - value);
  for (let i = 1; i < allowed.length; i += 1) {
    const candidate = allowed[i];
    const candidateDistance = Math.abs(candidate - value);
    if (candidateDistance < distance) {
      nearest = candidate;
      distance = candidateDistance;
    }
  }
  return nearest;
}

function formatResolvedAttributeValue(attribute: ItemResolvedAttribute): string {
  const chunks: string[] = [];
  if (typeof attribute.rate === "number") {
    chunks.push(`+${formatRateValue(attribute.rate)}`);
  } else if (typeof attribute.rawRate === "string" || typeof attribute.rawRate === "number") {
    chunks.push(`${attribute.rawRate}`);
  }

  if (typeof attribute.value === "number") {
    chunks.push(`+${formatDynamicNumber(attribute.value)}`);
  } else if (typeof attribute.rawValue === "string" || typeof attribute.rawValue === "number") {
    chunks.push(`${attribute.rawValue}`);
  }

  return chunks.length > 0 ? chunks.join(" | ") : "N/A";
}

/** Retire les balises rich-text du jeu (<H>, </>, <Polarity>, <color=…>…), qui ne sont que de la mise en forme. */
function stripGameRichText(text: string): string {
  return text.replace(/<\/?[A-Za-z][^>]*>|<\/>/g, "");
}

function renderTextWithDynamicMentions(
  rawText: string,
  level: number,
  valuesByIndex: Record<string, number>,
): ReactNode[] {
  const text = stripGameRichText(rawText);
  const tokenRegex = /#(\d+)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    const fullToken = match[0];
    const index = match[1];
    const start = match.index;

    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }

    const resolved = valuesByIndex[index];
    const inlineValue = resolved !== undefined ? formatDynamicNumber(resolved) : fullToken;
    parts.push(
      <span key={`mention-${start}-${fullToken}`} className="group relative inline-flex align-middle">
        <span className="mx-0.5 rounded-sm border border-gold/35 bg-gold/20 px-1.5 py-0.5 font-medium text-gold">
          {inlineValue}
        </span>
        <span className="pointer-events-none absolute left-1/2 top-full z-20 mt-1 hidden -translate-x-1/2 whitespace-nowrap rounded-sm border border-white/10 bg-ink/95 px-2 py-1 text-[11px] text-parch shadow-[0_8px_20px_rgba(0,0,0,0.45)] group-hover:block">
          {resolved !== undefined
            ? `#${index} | Niveau ${level}: ${formatDynamicNumber(resolved)}`
            : `#${index} | Niveau ${level}: valeur indisponible`}
        </span>
      </span>,
    );

    lastIndex = start + fullToken.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function formatElementKeyFallback(key: string): string {
  return key
    .replace(/^UI_Attr_/, "")
    .replace(/_Name$/, "")
    .replaceAll("_", " ");
}

function resolveElementalAffinity(
  item: ItemRecord,
  translatedTypeCompatibilityNames: string[],
): { key: string; label: string; iconSrc: string | null } | null {
  const index = item.typeCompatibility.textKeys.findIndex((key) => key.startsWith("UI_Attr_"));
  if (index === -1) {
    return null;
  }

  const key = item.typeCompatibility.textKeys[index];
  const icon = item.typeCompatibility.tags.find((tag) => tag.key === key)?.icon;
  const translatedLabel = translatedTypeCompatibilityNames[index];

  return {
    key,
    label:
      typeof translatedLabel === "string" && translatedLabel.trim().length > 0
        ? translatedLabel
        : formatElementKeyFallback(key),
    iconSrc: icon?.publicPath ?? icon?.placeholderPath ?? null,
  };
}

type ParsedBattlePetAttribute = {
  attrName: string;
  rate: string | null;
  value: string | null;
};

function parseBattlePetAttributes(value: ItemRawField | undefined): ParsedBattlePetAttribute[] {
  if (typeof value !== "string") {
    return [];
  }

  const normalized = value.replaceAll("\r", "");
  const objectRegex = /\{[^{}]*AttrName\s*=\s*"([^"]+)"[^{}]*\}/gm;
  const attributes: ParsedBattlePetAttribute[] = [];
  let match: RegExpExecArray | null;

  while ((match = objectRegex.exec(normalized)) !== null) {
    const chunk = match[0];
    const attrName = match[1];
    const rateMatch = chunk.match(/\bRate\s*=\s*(?:"([^"]+)"|(-?\d+(?:\.\d+)?))/);
    const valueMatch = chunk.match(/\bValue\s*=\s*(?:"([^"]+)"|(-?\d+(?:\.\d+)?))/);

    attributes.push({
      attrName,
      rate: rateMatch?.[1] ?? rateMatch?.[2] ?? null,
      value: valueMatch?.[1] ?? valueMatch?.[2] ?? null,
    });
  }

  return attributes;
}

/** Part des builds qui visent un Trait : une jauge, le décompte, et les fois où il passe en premier. */
function GenimonTraitShare({ row, total }: { row: GenimonTraitTally; total: number }) {
  const t = useTranslations("itemDetail");
  return (
    <span className="mt-2 block">
      <span className="block h-1 overflow-hidden bg-white/8">
        <span className="block h-full bg-gradient-to-r from-gold-deep to-gold-bright" style={{ width: `${(row.builds / total) * 100}%` }} />
      </span>
      <span className="mt-1 block text-xs tabular-nums text-muted">
        {t("genimonBuildShare", { count: row.builds, total })}
        {row.first > 0 ? ` · ${t("genimonBuildFirst", { count: row.first })}` : null}
      </span>
    </span>
  );
}

/**
 * Fond des pastilles posées sur l'illustration. La teinte seule est
 * translucide, et sur une arme sombre et rouge le texte cramoisi devenait
 * illisible : on la pose sur l'encre du thème, opaque.
 */
function opaqueTint(tint: string): string {
  return `linear-gradient(${tint}, ${tint}), var(--color-ink)`;
}

export default function ItemDetailClient({ category, item, relatedDrafts = [], weaponBuilds = [], weaponUsage = [], genimonUsage = [], genimonTraitBuild = null }: ItemDetailClientProps) {
  const [activeWeaponBuildIndex, setActiveWeaponBuildIndex] = useState(0);
  // Perso choisi pour l'arbre de Potentiel : son build donne l'ordre conseillé.
  const [activeUsageIndex, setActiveUsageIndex] = useState(0);
  const weaponBuild = weaponBuilds[activeWeaponBuildIndex] ?? weaponBuilds[0] ?? null;
  const t = useTranslations('itemDetail');
  const tc = useTranslations('common');
  const [favoriteItems] = useAtom(itemsFavoritesAtom);
  const [, toggleItemFavorite] = useAtom(toggleItemFavoriteAtom);
  const isModsCategory = category.id === "mods";
  const isGenimonsCategory = category.id === "genimons";
  const isWeaponsCategory = category.id === "weapons";
  // Passif dont les valeurs suivent le slider (mods : niveau, armes : niveau de fusion).
  const hasLeveledPassive = isModsCategory || isWeaponsCategory;
  // Par défaut la langue de la page, pour que le rendu serveur soit dans celle de l'URL.
  const locale = useLocale();
  const preferredLanguage = normalizeLanguageCodes(
    [locale, category.defaultDetailLanguage],
    category.availableLanguages,
    ["FR", "EN"],
  )[0];

  const selectedLanguageParser = useMemo(
    () =>
      parseAsStringLiteral(category.availableLanguages)
        .withDefault(preferredLanguage)
        .withOptions({ clearOnDefault: false }),
    [category.availableLanguages, preferredLanguage],
  );
  const [selectedLanguage, setSelectedLanguage] = useQueryState("lang", selectedLanguageParser);

  const translation = useMemo(
    () => getItemTranslation(item, selectedLanguage, category.availableLanguages),
    [item, selectedLanguage, category.availableLanguages],
  );
  const levelOptions = useMemo(() => normalizeScalingLevels(item), [item]);
  const defaultLevel =
    levelOptions.includes(item.scaling.defaultLevel) ? item.scaling.defaultLevel : levelOptions[0] ?? 0;
  const levelParser = useMemo(
    () =>
      parseAsInteger
        .withDefault(defaultLevel)
        .withOptions({ clearOnDefault: false }),
    [defaultLevel],
  );
  const [selectedLevelRaw, setSelectedLevelRaw] = useQueryState("lvl", levelParser);
  const selectedLevel = nearestAllowedLevel(
    typeof selectedLevelRaw === "number" ? selectedLevelRaw : defaultLevel,
    levelOptions,
  );
  const selectedLevelValues = item.scaling.valuesByLevel[String(selectedLevel)] ?? {};
  const selectedLevelAttributes = item.scaling.attributesByLevel[String(selectedLevel)] ?? [];
  const selectedLevelAttributesVisible = selectedLevelAttributes.filter(
    (attribute) =>
      attribute.attrName !== null ||
      attribute.rate !== null ||
      attribute.value !== null ||
      attribute.rawRate !== null ||
      attribute.rawValue !== null,
  );
  const dynamicValueEntries = Object.entries(selectedLevelValues).sort(
    ([a], [b]) => Number(a) - Number(b),
  );
  const dynamicValuesByIndex = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [index, value] of dynamicValueEntries) {
      out[index] = value;
    }
    return out;
  }, [dynamicValueEntries]);
  const sliderMinLevel = levelOptions[0] ?? 0;
  const sliderMaxLevel = levelOptions[levelOptions.length - 1] ?? sliderMinLevel;
  const hasScalingData =
    sliderMaxLevel > 0 ||
    dynamicValueEntries.length > 0 ||
    selectedLevelAttributesVisible.length > 0;

  const iconSrc = item.icon.publicPath ?? item.icon.placeholderPath ?? ITEM_FALLBACK_ICON;
  const affinityIconSrc = item.affinity.icon.publicPath ?? item.affinity.icon.placeholderPath;
  const selectedTolerance =
    item.tolerance.valuesByLevel[String(selectedLevel)] ??
    item.tolerance.baseCost;
  const fieldEntries = Object.entries(item.fields)
    .filter(([field]) => field.toLowerCase() !== "descvalues")
    .sort(([a], [b]) => a.localeCompare(b));
  const passiveEffectsRaw =
    item.fields.PassiveEffects === undefined ? "N/A" : formatRawFieldValue(item.fields.PassiveEffects);
  const battlePetId = typeof item.fields.BattlePetId === "number" ? item.fields.BattlePetId : null;
  const supportSkillId =
    typeof item.fields.BattlePet_SupportSkillId === "number" ? item.fields.BattlePet_SupportSkillId : null;
  const battlePetType =
    typeof item.fields.BattlePet_PetType === "string" ? item.fields.BattlePet_PetType : null;
  // Nom du type tel que le jeu l'affiche, et non le code interne `ResourceSType`.
  const itemSubTypeKey = getItemSubTypeKey(item);
  const resourceSType = itemSubTypeKey ? itemSubTypeLabel(itemSubTypeKey, selectedLanguage) : null;
  const genimonBreakLevels =
    Array.isArray(item.fields.PetBreakLevels)
      ? item.fields.PetBreakLevels.filter((value): value is number => typeof value === "number")
      : [];
  const genimonBreakEntryNums =
    Array.isArray(item.fields.PetBreakEntryNums)
      ? item.fields.PetBreakEntryNums.filter((value): value is number => typeof value === "number")
      : [];
  const genimonCollectRewardExp =
    typeof item.fields.PetCollectRewardExp === "number" ? item.fields.PetCollectRewardExp : null;
  const genimonMaxLevelExp =
    typeof item.fields.PetLevelMaxExpAtMaxLevel === "number"
      ? item.fields.PetLevelMaxExpAtMaxLevel
      : null;
  const genimonTotalExpAtMax =
    typeof item.fields.PetTotalExpAtMaxLevel === "number" ? item.fields.PetTotalExpAtMaxLevel : null;
  const resolvedAddModMultiplier =
    typeof item.fields.BattlePet_ResolvedAddModMultiplier === "string"
      ? item.fields.BattlePet_ResolvedAddModMultiplier
      : null;
  const genimonAttributes = useMemo(
    () =>
      parseBattlePetAttributes(
        item.fields.BattlePet_ResolvedAddAttrs ?? item.fields.BattlePet_AddAttrs,
      ),
    [item.fields.BattlePet_ResolvedAddAttrs, item.fields.BattlePet_AddAttrs],
  );
  const variantSiblings = useMemo(
    () => (isGenimonsCategory ? getGenimonVariants(item) : []),
    [isGenimonsCategory, item],
  );
  const hasAffinityData =
    Boolean(
      affinityIconSrc ||
        translation.affinityName ||
        item.affinity.char ||
        typeof item.stats.polarity === "number",
    );
  const elementalAffinity = resolveElementalAffinity(item, translation.typeCompatibilityNames);
  const textKeyNameLabel =
    category.id === "mods"
      ? "modNameKey"
      : category.id === "genimons"
        ? "genimonNameKey"
      : category.id === "weapons"
        ? "weaponNameKey"
        : category.id === "resources" || category.id === "fishing"
          ? "resourceNameKey"
          : "nameKey";
  const textKeyRows: Array<{ label: string; value: string | null }> = [
    {
      label: textKeyNameLabel,
      value: item.textKeys.modNameKey,
    },
    {
      label: "descriptionKey",
      value: item.textKeys.descriptionKey,
    },
    {
      label: "functionKey",
      value: item.textKeys.functionKey,
    },
  ];
  if (isModsCategory || isGenimonsCategory) {
    textKeyRows.push({
      label: "passiveEffectsDescKey",
      value: item.textKeys.passiveEffectsDescKey,
    });
  }
  if (isModsCategory) {
    textKeyRows.push(
      {
        label: "demonWedgeKey",
        value: item.textKeys.demonWedgeKey,
      },
      {
        label: "affinityNameKey",
        value: item.textKeys.affinityNameKey,
      },
      {
        label: "archiveNameKey",
        value: item.textKeys.archiveNameKey,
      },
    );
  }
  const showPassiveDescription = isModsCategory || isGenimonsCategory || isWeaponsCategory;
  const passiveDescriptionHasDynamicTokens =
    typeof translation.passiveEffectsDescription === "string" &&
    /#\d+/.test(translation.passiveEffectsDescription);
  const favoriteKey = `${category.id}:${item.id}`;
  const isFavorite = favoriteItems.has(favoriteKey);

  // Stats de combat des armes, dans fields (remplis depuis BattleWeapon).
  const weaponElement =
    isWeaponsCategory && typeof item.fields.Element === "string"
      ? ELEMENTS[item.fields.Element as ElementKey] ?? null
      : null;
  const weaponBaseAtk =
    isWeaponsCategory && typeof item.fields.BaseATK === "number" ? item.fields.BaseATK : null;
  const weaponMaxAtk =
    isWeaponsCategory && typeof item.fields.ATKMax === "number" ? item.fields.ATKMax : null;
  const weaponCri =
    isWeaponsCategory && typeof item.fields.CRI === "number" ? item.fields.CRI : null;
  const weaponCrd =
    isWeaponsCategory && typeof item.fields.CRD === "number" ? item.fields.CRD : null;

  // Arme de calamité (WeaponSubType = Hyper) : accent cramoisi et libellés à part.
  const isCalamity = isWeaponsCategory && isCalamityWeapon(item);
  const upcomingVersion = getUpcomingVersion(item.stats.releaseVersion);
  // Présent dans les données mais pas encore obtenable (rotation du théâtre à venir, date annoncée).
  const pendingAvailability = upcomingVersion ? null : getPendingAvailability(item.id);
  const availabilityDate = pendingAvailability
    ? formatAvailabilityDate(pendingAvailability.availableAt, toIntlLocale(locale))
    : null;
  const baseElHex = weaponElement?.hex ?? elementHexFromKey(elementalAffinity?.key);
  const elHex = isCalamity ? CALAMITY_ACCENT_HEX : baseElHex;
  const tinted = elHex !== GOLD_HEX;
  const calamityNodesUnlocked = isCalamity ? potentialNodesUnlocked(item.id, selectedLevel) : null;
  const calamityNodesTotal = isCalamity ? potentialNodesTotal(item.id) : null;
  // Code couleur de rareté (nom, filet, médaillon), voir docs/rarete-couleurs-jeu.md.
  const rarity = resolveItemRarity(item);
  // Élément qui teinte le board de Demon Wedges de l'arme.
  const wedgeElementKey =
    weaponBuild?.demonWedges.affinity ??
    (typeof item.fields.Element === "string" ? item.fields.Element : null) ??
    "Water";
  const displayName = translation.modName ?? `${category.displayName} ${item.modId}`;
  const subtitle = translation.demonWedgeName
    ? `${category.displayName} ${translation.demonWedgeName}`
    : translation.functionLabel ?? (isModsCategory ? "Demon Wedge" : category.displayName);

  return (
    <div className="space-y-4 md:space-y-8" data-rarity={rarityAttr(rarity)}>
      {/* Barre du haut */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/items/${category.slug}`}
            className="inline-flex items-center gap-2 border border-line/25 bg-panel/55 px-3 py-2 text-sm text-parch backdrop-blur-sm transition-colors hover:border-gold/40 hover:bg-panel/80"
          >
            <ArrowLeft className="h-4 w-4" />
            {tc('backToList')}
          </Link>
          <button
            type="button"
            onClick={() => toggleItemFavorite(favoriteKey)}
            className={`inline-flex items-center gap-2 border px-3 py-2 text-sm backdrop-blur-sm transition-colors ${
              isFavorite
                ? "border-crimson-bright/50 bg-crimson/10 text-crimson-bright"
                : "border-line/25 bg-panel/55 text-parch/85 hover:border-crimson-bright/40 hover:text-crimson-bright"
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? "fill-crimson-bright text-crimson-bright" : ""}`} />
            {isFavorite ? tc('removeFavorite') : tc('addFavorite')}
          </button>
        </div>

        <div className="flex items-center gap-2 border border-line/25 bg-panel/55 px-3 py-2 backdrop-blur-sm">
          <GlyphIcons.language className="h-4 w-4 text-gold/80" />
          <DnaSelect
            value={selectedLanguage}
            onChange={(event) => {
              setSelectedLanguage(event.target.value);
            }}
            aria-label={tc("language")}
            variant="bare"
            className="bg-transparent text-sm text-parch outline-none"
          >
            {category.availableLanguages.map((code) => (
              <option key={code} value={code} className="bg-panel">
                {getLanguageLabel(code)}
              </option>
            ))}
          </DnaSelect>
        </div>
      </div>

      {/* Hero : scène teintée par l'élément + colonne de stats */}
      <div className="grid gap-4 md:gap-5 lg:grid-cols-[1fr_360px]">
        {/* Scène : médaillon de l'icône + bandeau du nom */}
        <div
          className="relative flex min-h-[360px] items-center justify-center overflow-hidden border border-white/10"
          style={{ background: `radial-gradient(60% 60% at 50% 40%, ${elHex}22, transparent 60%), linear-gradient(180deg, rgba(20,19,17,0.4), rgba(8,7,6,0.62))` }}
        >
          {/* Bandeau du nom, en overlay */}
          <div className="absolute left-4 top-4 z-10 max-w-[82%] md:left-6 md:top-6">
            <p className="font-caps text-[0.6rem] uppercase tracking-[0.22em] text-gold">
              {category.technicalName} #{item.modId}
            </p>
            <h1 className="dna-rarity-name mt-0.5 font-display text-4xl md:text-5xl [text-shadow:0_2px_24px_rgba(0,0,0,0.85)]">
              {displayName}
            </h1>
            <div aria-hidden className="dna-rarity-line mt-1 w-40 max-w-full" />
            <p className="mt-1 font-display text-lg italic text-muted">{subtitle}</p>
            {typeof item.stats.rarity === "number" ? (
              <DnaStars value={item.stats.rarity} className="mt-1.5 text-sm" />
            ) : null}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {upcomingVersion ? (
                <span
                  className="inline-flex items-center gap-1.5 border border-hydro/50 px-2.5 py-1 font-caps text-[0.58rem] uppercase tracking-[0.14em] text-hydro"
                  style={{ background: opaqueTint("color-mix(in srgb, var(--color-hydro) 10%, transparent)") }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {tc("upcomingBadge", { version: upcomingVersion })}
                </span>
              ) : null}
              {availabilityDate ? (
                <span
                  className="inline-flex items-center gap-1.5 border border-hydro/50 px-2.5 py-1 font-caps text-[0.58rem] uppercase tracking-[0.14em] text-hydro"
                  style={{ background: opaqueTint("color-mix(in srgb, var(--color-hydro) 10%, transparent)") }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {tc("availabilityBadge", { date: availabilityDate })}
                </span>
              ) : null}
              {isCalamity ? (
                <span
                  className="inline-flex items-center gap-1.5 border px-2.5 py-1 font-caps text-[0.58rem] uppercase tracking-[0.14em]"
                  style={{ borderColor: `${CALAMITY_ACCENT_HEX}88`, background: opaqueTint(`${CALAMITY_ACCENT_HEX}22`), color: CALAMITY_ACCENT_HEX }}
                >
                  <Flame className="h-3.5 w-3.5" />
                  {t("calamityWeapon")}
                </span>
              ) : null}
              {elementalAffinity ? (
                <span
                  className="inline-flex items-center gap-1.5 border px-2.5 py-1 font-caps text-[0.58rem] uppercase tracking-[0.14em]"
                  style={{ borderColor: `${elHex}66`, background: opaqueTint(`${elHex}1f`), color: elHex }}
                >
                  {elementalAffinity.iconSrc ? (
                    <img src={elementalAffinity.iconSrc} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                  ) : null}
                  {elementalAffinity.label}
                </span>
              ) : null}
              {weaponElement ? (
                <span
                  className="inline-flex items-center gap-1.5 border px-2.5 py-1 font-caps text-[0.58rem] uppercase tracking-[0.14em]"
                  style={{ borderColor: `${elHex}66`, background: opaqueTint(`${elHex}1f`), color: elHex }}
                >
                  <img src={weaponElement.icon} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                  {weaponElement.label}
                </span>
              ) : null}
              {item.variants?.isPremium ? <DnaTag>{tc("premium")}</DnaTag> : null}
            </div>
          </div>

          {/* Sol lumineux */}
          <span
            aria-hidden
            className="absolute bottom-[10%] left-1/2 h-12 w-56 -translate-x-1/2 rounded-[50%] blur-md"
            style={{ background: `radial-gradient(ellipse, ${elHex}3a, transparent 70%)` }}
          />
          {/* Halo + médaillon de l'icône */}
          <span
            aria-hidden
            className="absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
            style={{ background: `radial-gradient(circle, ${elHex}33, transparent 64%)` }}
          />
          <div
            className="relative z-[1] grid h-44 w-44 place-items-center rounded-full border bg-ink/40 md:h-52 md:w-52"
            style={{ borderColor: `${elHex}66`, boxShadow: `0 0 44px -10px ${elHex}, inset 0 0 30px -12px ${elHex}` }}
          >
            {/* Rareté derrière l'icône ; le médaillon garde la couleur de l'élément. */}
            <DnaRarityHalo rarity={rarity} className="inset-[12%]" />
            <DnaItemIcon
              src={iconSrc}
              alt={`${category.technicalName} ${item.modId}`}
              width={96}
              height={96}
              className="relative h-[64%] w-[64%] object-contain drop-shadow-[0_10px_26px_rgba(0,0,0,0.6)]"
            />
          </div>

          {/* Stepper de fusion (doublons) dans la scène, comme l'écran d'arme du jeu */}
          {isWeaponsCategory && hasScalingData ? (
            <div className="absolute right-3 top-1/2 z-[2] -translate-y-1/2 md:right-5">
              <WeaponFusionTrack
                levels={levelOptions}
                value={selectedLevel}
                accentHex={tinted ? elHex : undefined}
                onChange={(level) => void setSelectedLevelRaw(level)}
              />
            </div>
          ) : null}
        </div>

        {/* Colonne de stats */}
        <aside className="flex flex-col gap-4">
          <DnaPanel className="p-4 md:p-5">
            <DnaSectionLabel>{category.technicalName} #{item.modId}</DnaSectionLabel>
            {hasScalingData ? (
              <div className="mt-3 flex items-end justify-between border-b border-white/6 pb-3">
                <div
                  className="font-caps text-2xl font-semibold leading-none"
                  style={{ color: tinted ? elHex : undefined }}
                >
                  {selectedLevel}
                  <small className="text-sm text-muted-2"> / {sliderMaxLevel}</small>
                </div>
                <div className="whitespace-pre-line text-right font-caps text-[0.52rem] uppercase leading-tight tracking-[0.14em] text-muted">
                  {isWeaponsCategory ? t("fusionLevelStacked") : t("activeLevelStacked")}
                </div>
              </div>
            ) : null}
            <div className="mt-1">
              {typeof item.stats.rarity === "number" ? (
                <DnaStatRow label={t("rarity")} value={<DnaStars value={item.stats.rarity} />} />
              ) : null}
              {hasAffinityData ? (
                <DnaStatRow
                  label={t("affinity")}
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      {affinityIconSrc ? (
                        <img src={affinityIconSrc} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                      ) : null}
                      {translation.affinityName ?? t("polarityFallback", { value: item.stats.polarity ?? "N/A" })}
                      {item.affinity.char ? ` (${item.affinity.char})` : ""}
                    </span>
                  }
                />
              ) : null}
              {elementalAffinity ? (
                <DnaStatRow
                  label={t("elementalAffinity")}
                  accent={tinted ? elHex : undefined}
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      {elementalAffinity.iconSrc ? (
                        <img src={elementalAffinity.iconSrc} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                      ) : null}
                      {elementalAffinity.label}
                    </span>
                  }
                />
              ) : null}
              {weaponElement ? (
                <DnaStatRow
                  label={t("element")}
                  accent={tinted ? elHex : undefined}
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      <img src={weaponElement.icon} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                      {weaponElement.label}
                    </span>
                  }
                />
              ) : null}
              {weaponBaseAtk !== null ? (
                <DnaStatRow
                  label={isCalamity ? t("calamityAttack") : "ATK"}
                  accent={tinted ? elHex : undefined}
                  value={
                    weaponMaxAtk !== null && weaponMaxAtk !== weaponBaseAtk
                      ? `${weaponBaseAtk} → ${weaponMaxAtk}`
                      : `${weaponBaseAtk}`
                  }
                />
              ) : null}
              {weaponCri !== null ? (
                <DnaStatRow label={t("critRate")} value={formatRateValue(weaponCri)} />
              ) : null}
              {weaponCrd !== null ? (
                <DnaStatRow label={t("critDamage")} value={formatRateValue(weaponCrd)} />
              ) : null}
              {typeof item.stats.cost === "number" ? (
                <DnaStatRow label={t("cost")} value={item.stats.cost} />
              ) : null}
              {typeof item.stats.maxLevel === "number" ? (
                <DnaStatRow label={t("maxLevel")} value={item.stats.maxLevel} />
              ) : null}
              {isModsCategory ? (
                <DnaStatRow label={t("tolerance")} value={selectedTolerance ?? "N/A"} className="border-b-0" />
              ) : null}
            </div>
          </DnaPanel>

          {hasScalingData && !isWeaponsCategory ? (
            <DnaPanel className="p-4">
              <DnaSectionLabel>{t("progressionLevel")}</DnaSectionLabel>
              <div className="mt-3 flex items-center justify-between font-caps text-xs uppercase tracking-[0.14em] text-muted">
                <span>Lv {selectedLevel}</span>
                <span>Max {sliderMaxLevel}</span>
              </div>
              <input
                type="range"
                min={sliderMinLevel}
                max={sliderMaxLevel}
                step={1}
                value={selectedLevel}
                onChange={(event) => {
                  const requested = Number(event.target.value);
                  const nextLevel = nearestAllowedLevel(requested, levelOptions);
                  void setSelectedLevelRaw(nextLevel);
                }}
                className="mt-2 w-full cursor-pointer"
                style={{ accentColor: tinted ? elHex : GOLD_HEX }}
                aria-label={`Niveau du ${category.technicalName}`}
              />
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
                <span>Défaut {item.scaling.defaultLevel}</span>
                <span>Max {item.scaling.maxLevel}</span>
                <span>Dyn {dynamicValueEntries.length}</span>
              </div>
            </DnaPanel>
          ) : null}
        </aside>
      </div>

      {upcomingVersion ? (
        <DnaPanel className="flex items-start gap-3 p-4 text-sm text-hydro">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{tc("upcomingNotice", { version: upcomingVersion })}</p>
        </DnaPanel>
      ) : null}

      {pendingAvailability && availabilityDate ? (
        <DnaPanel className="flex items-start gap-3 p-4 text-sm text-hydro">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {tc(pendingAvailability.source === "theatre" ? "availabilityNoticeTheatre" : "availabilityNoticeAnnounced", {
              date: availabilityDate,
            })}
          </p>
        </DnaPanel>
      ) : null}

      {/* Fusion de calamité & Potentiel (armes Hyper) */}
      {isCalamity ? (
        <DnaPanel className="border-crimson-bright/25 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DnaSectionLabel>{t("calamityFusionAndPotential")}</DnaSectionLabel>
            <Link
              href="/items/weapons/about"
              className="inline-flex items-center gap-2 rounded-sm border border-crimson-bright/35 bg-crimson/10 px-3 py-1.5 text-xs font-medium text-crimson-bright transition-colors hover:bg-crimson/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t("calamityGuide")}
            </Link>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-parch/85">
            {t("calamityGuideIntro")}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="border border-crimson-bright/25 bg-crimson/10 p-3">
              <p className="font-caps text-[0.6rem] uppercase tracking-[0.22em] text-muted">{t("fusionLevel")}</p>
              <p className="mt-1 font-caps text-2xl font-semibold" style={{ color: CALAMITY_ACCENT_HEX }}>
                {selectedLevel}
                <small className="text-sm text-muted-2"> / {sliderMaxLevel}</small>
              </p>
            </div>
            <div className="border border-white/10 bg-ink/55 p-3">
              <p className="font-caps text-[0.6rem] uppercase tracking-[0.22em] text-muted">{t("unlockedPotentials")}</p>
              <p className="mt-1 font-caps text-2xl font-semibold text-parch">
                {calamityNodesUnlocked === null ? (
                  <span className="text-base text-muted-2">{t("treeNotDetailed")}</span>
                ) : (
                  <>
                    {calamityNodesUnlocked}
                    <small className="text-sm text-muted-2"> / {calamityNodesTotal}</small>
                  </>
                )}
              </p>
            </div>
            <div className="border border-white/10 bg-ink/55 p-3">
              <p className="font-caps text-[0.6rem] uppercase tracking-[0.22em] text-muted">{t("technicalSubtype")}</p>
              <p className="mt-1 font-caps text-lg font-semibold" style={{ color: CALAMITY_ACCENT_HEX }}>
                Hyper
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 rounded-sm border border-white/10 bg-ink/55 px-3 py-2 text-sm text-parch/85">
              <GlyphIcons.lock className="h-4 w-4 shrink-0 text-crimson-bright" />
              {t("maxOneCalamityEquipped")}
            </div>
            <div className="flex items-center gap-2.5 rounded-sm border border-white/10 bg-ink/55 px-3 py-2 text-sm text-parch/85">
              <Target className="h-4 w-4 shrink-0 text-crimson-bright" />
              {t("potentialOnlyWithPreferred")}
            </div>
          </div>

          {weaponUsage.length > 0 ? (
            <div className="mt-5 border-t border-white/10 pt-5">
              <p className="text-sm text-parch/85">{t("charactersPathIntro")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {weaponUsage.map((usage, index) => {
                  const active = index === activeUsageIndex;
                  return (
                    <button
                      key={`${usage.characterId}-${usage.buildName}-${index}`}
                      type="button"
                      onClick={() => setActiveUsageIndex(index)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-sm border px-3 py-1.5 text-left text-xs transition-colors",
                        active
                          ? "border-crimson/60 bg-crimson/10 text-parch"
                          : "border-white/10 bg-ink/55 text-parch/85 hover:border-crimson/40",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        {usage.portrait ? (
                          <img
                            src={usage.portrait}
                            alt=""
                            width={36}
                            height={36}
                            loading="lazy"
                            className="h-9 w-9 shrink-0 rounded-full border border-white/10 object-cover"
                          />
                        ) : null}
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{usage.name}</span>
                          <span className="block truncate text-muted">{usage.buildName}</span>
                        </span>
                      </span>
                      {usage.viaExtraProficiency ? (
                        <span className="mt-1 block text-[0.68rem] text-muted">
                          {t("charactersExtraProficiency")}
                        </span>
                      ) : !usage.hasProficiency ? (
                        <span className="mt-1 block text-[0.68rem] text-crimson-bright">
                          {t("charactersNoProficiency")}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {weaponUsage[activeUsageIndex] && !weaponUsage[activeUsageIndex].potentialOrder ? (
                <p className="mt-3 text-xs text-muted">{t("charactersPathUnknown")}</p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5 border-t border-white/10 pt-5">
            <CalamityPotentialTree
              weaponItemId={item.id}
              lang={selectedLanguage}
              fusionLevel={selectedLevel}
              recommendedOrder={weaponUsage[activeUsageIndex]?.potentialOrder ?? null}
            />
          </div>
        </DnaPanel>
      ) : null}

      {/* Build de Demon Wedges recommandé (armes) */}
      {isWeaponsCategory && weaponBuild && weaponBuild.demonWedges.slots.length > 0 ? (
        <DnaPanel className="p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <DnaSectionLabel>{t("weaponBuildTitle")}</DnaSectionLabel>
            <GameCodeCopyButton
              code={weaponGameCode(
                weaponBuild.weaponId,
                weaponBuild.demonWedges.slots.map((slot) => ({ position: slot.position, itemId: slot.item?.itemId })),
              )}
              source="weapon-build"
            />
          </div>
          {weaponBuilds.length > 1 ? (
            <div className="mt-3 flex justify-center">
              <DnaSegmented
                ariaLabel={t("weaponBuildTitle")}
                value={String(activeWeaponBuildIndex)}
                onChange={(v: string) => setActiveWeaponBuildIndex(Number(v))}
                options={weaponBuilds.map((b, i) => ({
                  value: String(i),
                  label:
                    b.buildName?.[selectedLanguage] ??
                    b.buildName?.EN ??
                    b.buildName?.FR ??
                    `#${i + 1}`,
                }))}
              />
            </div>
          ) : null}
          <div className="mt-5">
            <DemonWedgeLayout
              slots={weaponBuild.demonWedges.slots}
              centerItem={null}
              affinity={{}}
              elementKey={wedgeElementKey}
              lang={selectedLanguage}
              showTrackAdjust
            />
            {(() => {
              const note = weaponBuild.demonWedges.note?.[selectedLanguage] ?? weaponBuild.demonWedges.note?.EN ?? weaponBuild.demonWedges.note?.FR;
              return note ? <p className="mx-auto mt-4 max-w-prose text-center text-xs text-muted-2">{note}</p> : null;
            })()}
          </div>
        </DnaPanel>
      ) : null}

      {/* Persos qui utilisent cette arme. Sur une arme de calamité la liste est
          déjà affichée, cliquable, au-dessus de l'arbre de Potentiel. */}
      {isWeaponsCategory && !isCalamity && weaponUsage.length > 0 ? (
        <DnaPanel className="p-4 md:p-5">
          <DnaSectionLabel>{t("charactersTitle")}</DnaSectionLabel>
          <p className="mt-2 text-sm text-parch/85">{t("charactersIntro")}</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {weaponUsage.map((usage, index) => (
              <li key={`${usage.characterId}-${usage.buildName}-${index}`} className="min-w-0">
                <Link
                  href={`${usage.href}?tab=build`}
                  className="flex items-center justify-between gap-3 rounded-sm border border-white/10 bg-ink/55 px-3 py-2 transition-colors hover:border-gold/40"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    {usage.portrait ? (
                      <img
                        src={usage.portrait}
                        alt=""
                        width={40}
                        height={40}
                        loading="lazy"
                        className="h-10 w-10 shrink-0 rounded-full border border-white/10 object-cover"
                      />
                    ) : null}
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-parch">{usage.name}</span>
                      <span className="block truncate text-xs text-muted">{usage.buildName}</span>
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-sm border px-2 py-0.5 text-[0.68rem]",
                      usage.rank === "best"
                        ? "border-gold/40 bg-gold/10 text-gold"
                        : "border-white/10 text-muted",
                    )}
                  >
                    {usage.rank === "best" ? t("charactersRankBest") : t("charactersRankAlternative")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </DnaPanel>
      ) : null}

      {/* Le build de la créature : les Traits que les builds du site y visent le plus. */}
      {isGenimonsCategory && genimonTraitBuild ? (
        <DnaPanel className="p-4 md:p-5">
          <DnaSectionLabel>{t("genimonBuildTitle")}</DnaSectionLabel>
          <p className="mt-2 max-w-3xl text-sm text-parch/85">
            {t("genimonBuildIntro", { count: genimonTraitBuild.totalBuilds, slots: genimonTraitBuild.slots })}
          </p>

          <ol className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {genimonTraitBuild.recommended.map((row, index) => (
              <li key={row.trait.key} className="flex gap-3 border border-gold/30 bg-gold/6 p-3">
                <span className="relative shrink-0 self-start">
                  {row.trait.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={row.trait.icon} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 object-contain" />
                  ) : (
                    <span className="block h-14 w-14" />
                  )}
                  <span className="absolute -left-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-gold font-caps text-[0.62rem] leading-none text-ink">
                    {index + 1}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg leading-tight text-parch">{row.trait.name}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-parch/75">{row.trait.effect}</span>
                  <GenimonTraitShare row={row} total={genimonTraitBuild.totalBuilds} />
                </span>
              </li>
            ))}
          </ol>

          {genimonTraitBuild.others.length > 0 ? (
            <>
              <h3 className="mt-5 font-caps text-[0.6rem] uppercase tracking-[0.2em] text-gold">{t("genimonBuildOthers")}</h3>
              <ul className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {genimonTraitBuild.others.map((row) => (
                  <li key={row.trait.key} className="flex items-center gap-3">
                    <TraitTooltip trait={row.trait}>
                      <span className="flex w-40 shrink-0 cursor-help items-center gap-3">
                        {row.trait.icon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={row.trait.icon} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 shrink-0 object-contain" />
                        ) : null}
                        <span className="text-sm text-parch">{row.trait.name}</span>
                      </span>
                    </TraitTooltip>
                    <span className="min-w-0 flex-1">
                      <GenimonTraitShare row={row} total={genimonTraitBuild.totalBuilds} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </DnaPanel>
      ) : null}

      {/* Personnages qui emmènent ce Géniemon, et ce qu'ils y greffent. */}
      {isGenimonsCategory && genimonUsage.length > 0 ? (
        <DnaPanel className="p-4 md:p-5">
          <DnaSectionLabel>{t("charactersTitle")}</DnaSectionLabel>
          <p className="mt-2 text-sm text-parch/85">{t("genimonCharactersIntro")}</p>
          <ul className="mt-4 grid gap-2 lg:grid-cols-2">
            {genimonUsage.map((usage, index) => (
              <li key={`${usage.characterId}-${usage.buildName}-${index}`} className="min-w-0">
                <Link
                  href={`${usage.href}?tab=build`}
                  className="flex h-full flex-col gap-2 rounded-sm border border-white/10 bg-ink/55 px-3 py-2 transition-colors hover:border-anemo/40"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-3">
                      {usage.portrait ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={usage.portrait}
                          alt=""
                          width={40}
                          height={40}
                          loading="lazy"
                          className="h-10 w-10 shrink-0 rounded-full border border-white/10 object-cover"
                        />
                      ) : null}
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-parch">{usage.name}</span>
                        <span className="block truncate text-xs text-muted">{usage.buildName}</span>
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-sm border px-2 py-0.5 text-[0.68rem]",
                        usage.rank === "best"
                          ? "border-gold/40 bg-gold/10 text-gold"
                          : "border-white/10 text-muted",
                      )}
                    >
                      {usage.rank === "best" ? t("genimonRankBest") : t("charactersRankAlternative")}
                    </span>
                  </span>

                  {/*
                    Les Traits visés, souvent ce qu'on vient chercher ici. Tant
                    qu'aucun build n'en donne, pas de ligne : un vide aurait
                    l'air d'une donnée perdue.
                  */}
                  {usage.traits.length > 0 ? (
                    <span className="flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-2">
                      {usage.traits.map((trait) => (
                        <TraitTooltip key={trait.key} trait={trait}>
                          <span className="inline-flex cursor-help items-center gap-1.5 rounded-full border border-white/10 bg-panel/45 py-0.5 pl-1 pr-2">
                            {trait.icon ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={trait.icon} alt="" width={18} height={18} loading="lazy" className="h-[18px] w-[18px]" />
                            ) : null}
                            <span className="text-[0.7rem] text-parch/85">{trait.name}</span>
                          </span>
                        </TraitTooltip>
                      ))}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </DnaPanel>
      ) : null}

      {/* Variantes (génimon) */}
      {isGenimonsCategory && variantSiblings.length > 1 ? (
        <DnaPanel className="p-3 md:p-5">
          <DnaSectionLabel>{t("variantsTitle")}</DnaSectionLabel>
          <div className="mt-3 md:mt-4 grid grid-cols-2 gap-2 md:gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {variantSiblings.map((sibling) => {
              const isCurrent = sibling.id === item.id;
              const siblingTranslation = getItemTranslation(sibling, selectedLanguage, category.availableLanguages);
              const siblingIsPremium = sibling.variants?.isPremium ?? false;
              const siblingIcon = sibling.icon.publicPath ?? sibling.icon.placeholderPath ?? ITEM_FALLBACK_ICON;
              return (
                <Link
                  key={sibling.id}
                  href={`/items/${category.slug}/${sibling.id}`}
                  data-rarity={rarityAttr(resolveItemRarity(sibling))}
                  className={`group flex items-center gap-3 rounded-sm border px-3 py-2 transition-colors ${
                    isCurrent
                      ? "border-gold/50 bg-gold/10"
                      : "border-white/10 bg-ink/55 hover:border-gold/40"
                  } ${siblingIsPremium ? "ring-1 ring-gold/30" : ""}`}
                >
                  <span className="dna-rarity-slot grid h-10 w-10 shrink-0 place-items-center rounded-sm border p-1">
                    <DnaItemIcon src={siblingIcon} alt="" width={40} height={40} loading="lazy" className="h-full w-full object-contain" />
                  </span>
                  <div className="min-w-0">
                    <p className="dna-rarity-name truncate text-sm font-medium">
                      {siblingTranslation.modName ?? `#${sibling.modId}`}
                    </p>
                    {siblingIsPremium ? <span className="text-xs text-gold">{tc("premium")}</span> : null}
                  </div>
                </Link>
              );
            })}
          </div>
        </DnaPanel>
      ) : null}

      <section className="grid gap-3 md:gap-4 lg:grid-cols-3">
        <DnaPanel className="p-4 md:p-5 lg:col-span-2">
          <DnaSectionLabel>{t("descriptionTitle")}</DnaSectionLabel>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-parch/85">
            {translation.description
              ? renderTextWithDynamicMentions(
                  translation.description,
                  selectedLevel,
                  dynamicValuesByIndex,
                )
              : "No description available in the selected language."}
          </p>
          {showPassiveDescription ? (
            <div className="mt-5 border-t border-white/10 pt-4">
              <h3 className="font-caps text-[0.66rem] uppercase tracking-[0.24em] text-gold">
                {isModsCategory
                  ? `Description effet passif (niveau ${selectedLevel})`
                  : isWeaponsCategory
                    ? `Effet de fusion (niveau ${selectedLevel})`
                    : "Description trait passif"}
              </h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-parch/85">
                {translation.passiveEffectsDescription
                  ? renderTextWithDynamicMentions(
                      translation.passiveEffectsDescription,
                      selectedLevel,
                      dynamicValuesByIndex,
                    )
                  : "No passive effects description available in the selected language."}
              </p>
              {passiveDescriptionHasDynamicTokens ? (
                <p className="mt-2 text-xs text-muted-2">
                  Survole les valeurs en surbrillance pour voir le token source <code>#n</code>.
                </p>
              ) : null}
              <details className="mt-3 rounded-sm border border-white/10 bg-ink/55 p-3">
                <summary className="cursor-pointer select-none text-xs uppercase tracking-[0.18em] text-parch/85">
                  {hasLeveledPassive
                    ? `Variables dynamiques (niveau ${selectedLevel})`
                    : "Variables dynamiques"}
                </summary>
                <div className="mt-3 flex flex-wrap gap-2">
                  {dynamicValueEntries.length > 0 ? (
                    dynamicValueEntries.map(([index, value]) => (
                      <DnaTag key={`dynamic-${index}`}>
                        #{index} = {formatDynamicNumber(value)}
                      </DnaTag>
                    ))
                  ) : (
                    <span className="text-xs text-muted-2">{t("noDynamicVariables")}</span>
                  )}
                </div>
              </details>
            </div>
          ) : null}

          {isModsCategory ? (
            <div className="mt-5 border-t border-white/10 pt-4">
              <h3 className="font-caps text-[0.66rem] uppercase tracking-[0.24em] text-gold">
                {t("resolvedAttributes", { level: selectedLevel })}
              </h3>
              {selectedLevelAttributesVisible.length === 0 ? (
                <p className="mt-2 text-sm text-muted-2">{t("noScalableAttributes")}</p>
              ) : (
                <div className="mt-2">
                  {selectedLevelAttributesVisible.map((attribute, index) => (
                    <DnaStatRow
                      key={`resolved-attr-${attribute.attrName ?? "unknown"}-${index}`}
                      accent={tinted ? elHex : undefined}
                      label={
                        <span className="flex flex-col">
                          <span className="text-parch">{attribute.attrName ?? "Attr"}</span>
                          {attribute.allowModMultiplier ? (
                            <span className="text-[11px] text-muted-2">
                              Multiplicateur : {attribute.allowModMultiplier}
                            </span>
                          ) : null}
                        </span>
                      }
                      value={formatResolvedAttributeValue(attribute)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {isGenimonsCategory ? (
            <div className="mt-5 border-t border-white/10 pt-4">
              <h3 className="font-caps text-[0.66rem] uppercase tracking-[0.24em] text-gold">
                {t("passiveTraitAttributes")}
              </h3>
              {genimonAttributes.length === 0 ? (
                <p className="mt-2 text-sm text-muted-2">{t("noResolvedAttributes")}</p>
              ) : (
                <div className="mt-2">
                  {genimonAttributes.map((attribute, index) => {
                    const pieces: string[] = [];
                    if (attribute.rate) {
                      pieces.push(`Rate: ${attribute.rate}`);
                    }
                    if (attribute.value) {
                      pieces.push(`Value: ${attribute.value}`);
                    }
                    return (
                      <DnaStatRow
                        key={`genimon-attr-${attribute.attrName}-${index}`}
                        accent={tinted ? elHex : undefined}
                        label={<span className="text-parch">{attribute.attrName}</span>}
                        value={
                          pieces.length > 0
                            ? renderTextWithDynamicMentions(
                                pieces.join(" | "),
                                selectedLevel,
                                dynamicValuesByIndex,
                              )
                            : "N/A"
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </DnaPanel>

        <DnaPanel className="p-4 md:p-5">
          <DnaSectionLabel>{t("localizedInfoTitle")}</DnaSectionLabel>
          <dl className="mt-3 md:mt-4 space-y-2 md:space-y-3 text-sm">
            <div>
              <dt className="text-muted">{t("functionLabel")}</dt>
              <dd className="text-parch">{translation.functionLabel ?? "N/A"}</dd>
            </div>
            {resourceSType ? (
              <div>
                <dt className="text-muted">{t("resourceType")}</dt>
                <dd className="text-parch">{resourceSType}</dd>
              </div>
            ) : null}
            {isModsCategory ? (
              <>
                <div>
                  <dt className="text-muted">{t("archiveName")}</dt>
                  <dd className="text-parch">{translation.archiveName ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("affinity")}</dt>
                  <dd className="text-parch">
                    {translation.affinityName ?? "N/A"}
                    {item.affinity.char ? ` (${item.affinity.char})` : ""}
                  </dd>
                </div>
                {elementalAffinity ? (
                  <div>
                    <dt className="text-muted">{t("elementalAffinity")}</dt>
                    <dd className="inline-flex items-center gap-2 text-parch">
                      {elementalAffinity.iconSrc ? (
                        <img
                          src={elementalAffinity.iconSrc}
                          alt={elementalAffinity.label}
                          width={20}
                          height={20}
                          className="h-5 w-5 object-contain"
                        />
                      ) : null}
                      {elementalAffinity.label}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-muted">PassiveEffects</dt>
                  <dd className="text-parch">{passiveEffectsRaw}</dd>
                </div>
                <div>
                  <dt className="text-muted">Archive id</dt>
                  <dd className="text-parch">{item.archiveId ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Tolerance (niveau {selectedLevel})</dt>
                  <dd className="text-parch">{selectedTolerance ?? "N/A"}</dd>
                </div>
              </>
            ) : null}
            {isGenimonsCategory ? (
              <>
                <div>
                  <dt className="text-muted">Battle Pet ID</dt>
                  <dd className="text-parch">{battlePetId ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Support Skill ID</dt>
                  <dd className="text-parch">{supportSkillId ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Battle Pet Type</dt>
                  <dd className="text-parch">{battlePetType ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Trait key</dt>
                  <dd className="text-parch">{item.textKeys.passiveEffectsDescKey ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">PassiveEffects (raw)</dt>
                  <dd className="text-parch">{passiveEffectsRaw}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("ascensionTiers")}</dt>
                  <dd className="text-parch">
                    {genimonBreakLevels.length > 0 ? genimonBreakLevels.join(" / ") : "N/A"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{t("ascensionSteps")}</dt>
                  <dd className="text-parch">
                    {genimonBreakEntryNums.length > 0 ? genimonBreakEntryNums.join(", ") : "N/A"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">EXP collecte (rupture)</dt>
                  <dd className="text-parch">{genimonCollectRewardExp ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("maxLevelExp")}</dt>
                  <dd className="text-parch">{genimonMaxLevelExp ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("totalExpToMax")}</dt>
                  <dd className="text-parch">{genimonTotalExpAtMax ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">AddModMultiplier (resolu)</dt>
                  <dd className="whitespace-pre-wrap text-parch">
                    {resolvedAddModMultiplier ?? "N/A"}
                  </dd>
                </div>
              </>
            ) : null}
          </dl>

        </DnaPanel>
      </section>

      <section className="grid gap-3 md:gap-4 lg:grid-cols-2">
        <DnaPanel className="p-4 md:p-5">
          <DnaSectionLabel>{t("textKeysTitle")}</DnaSectionLabel>
          <dl className="mt-3 md:mt-4 space-y-2 md:space-y-3 text-sm">
            {textKeyRows.map((row) => (
              <div key={row.label}>
                <dt className="text-muted">{row.label}</dt>
                <dd className="text-parch">{row.value ?? "N/A"}</dd>
              </div>
            ))}
          </dl>
        </DnaPanel>

        <DnaPanel className="p-4 md:p-5">
          <DnaSectionLabel>{t("technicalTitle")}</DnaSectionLabel>
          <dl className="mt-3 md:mt-4 space-y-2 md:space-y-3 text-sm">
            <div>
              <dt className="text-muted">id</dt>
              <dd className="text-parch">{item.id}</dd>
            </div>
            <div>
              <dt className="text-muted">game icon path</dt>
              <dd className="break-all text-parch">{item.icon.gamePath ?? "N/A"}</dd>
            </div>
            <div>
              <dt className="text-muted">public icon path</dt>
              <dd className="break-all text-parch">{item.icon.publicPath ?? "N/A"}</dd>
            </div>
            {isModsCategory ? (
              <>
                <div>
                  <dt className="text-muted">affinity icon path</dt>
                  <dd className="break-all text-parch">{item.affinity.icon.publicPath ?? "N/A"}</dd>
                </div>
                <div>
                  <dt className="text-muted">tolerance base / step</dt>
                  <dd className="text-parch">
                    {item.tolerance.baseCost ?? "N/A"} / {item.tolerance.costChange ?? "N/A"}
                  </dd>
                </div>
              </>
            ) : null}
          </dl>
        </DnaPanel>
      </section>

      {relatedDrafts.length > 0 && (
        <DnaPanel className="p-4 md:p-5">
          <DnaSectionLabel>{t("relatedDraftsTitle")}</DnaSectionLabel>
          <div className="mt-3 md:mt-4 space-y-2 md:space-y-3">
            {relatedDrafts.map((draft) => {
              const draftName =
                resolveDraftTextByLanguage(draft.productName, selectedLanguage, category.availableLanguages) ??
                `Plan #${draft.draftId}`;
              const iconSrc = draft.productIcon.publicPath ?? draft.productIcon.placeholderPath;
              return (
                <Link
                  key={`${draft.draftId}-${draft.relation}`}
                  href={draft.href}
                  className="flex items-center gap-3 rounded-sm border border-white/10 bg-ink/55 px-4 py-3 transition-colors hover:border-gold/40 hover:bg-panel/75"
                >
                  {iconSrc && (
                    <img src={iconSrc} alt="" width={32} height={32} loading="lazy" className="h-8 w-8 shrink-0 object-contain" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-parch">{draftName}</p>
                    <p className="text-xs text-muted">
                      Plan #{draft.draftId}
                      {" — "}
                      {draft.relation === "product" ? "Fabrique cet item" : "Utilise cet item comme ingredient"}
                    </p>
                  </div>
                  <ChevronDown className="h-4 w-4 -rotate-90 text-muted" />
                </Link>
              );
            })}
          </div>
        </DnaPanel>
      )}

      <RawFieldsSection fieldEntries={fieldEntries} />
    </div>
  );
}
