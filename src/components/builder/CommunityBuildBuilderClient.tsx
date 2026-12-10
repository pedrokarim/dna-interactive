"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { DnaSelect } from "@/components/dna/Select";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toGameDataLangCode, toLocale } from "@/i18n/config";
import { DnaGenimonTraitEditor, type DnaTraitCategoryGroup } from "@/components/dna/GenimonTraitEditor";
import { genimonTraitSlots, resolveBuildTrait, sanitizeTraitKeys } from "@/lib/genimons/build-traits";
import { TRAIT_CATEGORIES, categoryIconSrc, getTraitsByCategory } from "@/lib/genimons/traits";
import { useRouter } from "@/i18n/navigation";
import { createPortal } from "react-dom";
import { ClipboardPaste, Download, Upload, Link2, Share2 } from "lucide-react";
import { BuilderCharacterPicker } from "@/components/builder/CharacterPicker";
import { DnaButton } from "@/components/dna/Button";
import { DnaDialog } from "@/components/dna/Dialog";
import { DnaChip } from "@/components/dna/Chip";
import { DnaConsonanceEditor } from "@/components/dna/ConsonanceEditor";
import { DnaDemonWedgeEditor } from "@/components/dna/DemonWedgeEditor";
import { DnaDraftStatus, type DraftState } from "@/components/dna/DraftStatus";
import { DnaField } from "@/components/dna/Field";
import { DnaItemPicker, type DnaPickerItem } from "@/components/dna/ItemPicker";
import { DnaPanel } from "@/components/dna/Panel";
import { DnaPriorityList, type PriorityItem } from "@/components/dna/PriorityList";
import { DnaSectionLabel } from "@/components/dna/SectionLabel";
import { DnaSwitch } from "@/components/dna/Switch";
import { DnaSegmented } from "@/components/dna/Segmented";
import { DnaSlotRow, type SlotEntry } from "@/components/dna/SlotRow";
import { useDialogA11y } from "@/components/dna/useDialogA11y";
import { ELEMENTS, ELEMENT_KEYS, type ElementKey } from "@/components/dna/elements";
import type { WedgeSlotData } from "@/components/dna/_wedge";
import {
  createCommunityBuildExport,
  decodeBuildParam,
  encodeBuildParam,
  parseBuildJsonText,
  parseBuildXmlText,
  serializeBuildJson,
  serializeBuildXml,
  validateCommunityBuildExport,
} from "@/lib/community-builds/build-io";
import { isCenterDemonWedgeItemId } from "@/lib/community-builds/center-wedges";
import { characterGameCode, consonanceGameCode, weaponGameCode } from "@/lib/community-builds/game-code";
import type { GameCodeImportContext } from "@/lib/community-builds/game-code-import";
import { GameCodeCopyButton } from "@/components/game-code/GameCodeCopyButton";
import {
  GameCodeImportDialog,
  type GameCodeImportResult,
  type GameCodeImportTarget,
} from "@/components/game-code/GameCodeImportDialog";
import { canEquipAsCenter, canEquipOnCharacter } from "@/lib/community-builds/wedge-rules";
import type { BuilderOptions } from "@/lib/community-builds/options";
import type { CommunityBuildPayload } from "@/lib/community-builds/validation";
import { BUILD_TAGS, type BuildTag } from "@/lib/community-builds/validation";
import { captureAnalytics } from "@/lib/analytics";
import { BuildProficiencyAdvice } from "@/components/characters/BuildProficiencyAdvice";
import { CalamityPotentialTree } from "@/components/items/CalamityPotentialTree";
import { hasCalamityPotentialTree, pickPotentialNode } from "@/lib/items/calamity-weapons";
import { suggestProficienciesFor } from "@/lib/characters/weapon-proficiency";
import { X_BUTTON_CLASS, XIcon } from "@/components/icons/BrandIcons";
import { toIntlLocale } from "@/lib/intl-locale";
import { useLeaveSite } from "@/components/site/LeaveSiteGuard";

const STAT_IDS = ["ATK", "CritRate", "CritDmg", "SkillDmg", "ElementDmg", "HP", "DEF"] as const;

function subscribeMounted() {
  return () => undefined;
}

type EditingTarget =
  | { kind: "demon"; position: number }
  | { kind: "center" }
  | { kind: "consonance"; position: number }
  | { kind: "weaponWedge"; weaponId: string; weaponClass: "melee" | "ranged"; position: number }
  | { kind: "weaponAffinity"; weaponId: string }
  | { kind: "team" }
  | null;

// Demon Wedges d'une arme dans ce build (8 cases + une affinité d'élément),
// indépendants du build canonique de la fiche arme.
type WeaponWedgeConfig = { slots: WedgeSlotData[]; affinity: ElementKey | null };

const TEAM_ROLES = ["DPS", "Sub-DPS", "Support", "Heal", "Tank"] as const;
type TeamRole = (typeof TEAM_ROLES)[number];
const DEFAULT_ROLE: TeamRole = "DPS";
type TeamMember = { character: DnaPickerItem; role: TeamRole };

type StoredDraft = {
  title: string;
  note: string;
  payload: CommunityBuildPayload;
  updatedAt: string;
};

type ServerDraft = {
  title: string | null;
  note: string | null;
  payload: CommunityBuildPayload;
  updatedAt: string;
};

// Réconciliation du brouillon local avec celui du serveur (§3.5 du cadrage).
type ReconcileState =
  | { kind: "conflict"; local: StoredDraft; server: ServerDraft }
  | { kind: "import"; local: StoredDraft }
  | null;

// Clés triées : jsonb ne garde pas leur ordre, une comparaison brute
// donnerait de faux conflits.
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(",")}}`;
}

function sameDraftContent(
  a: { title?: string | null; note?: string | null; payload: CommunityBuildPayload },
  b: { title?: string | null; note?: string | null; payload: CommunityBuildPayload },
): boolean {
  return (
    stableStringify({ title: a.title ?? "", note: a.note ?? "", payload: a.payload }) ===
    stableStringify({ title: b.title ?? "", note: b.note ?? "", payload: b.payload })
  );
}

/** Heure d'enregistrement d'un brouillon, dans la langue de la page. */
function fmtDraftTime(value: string, locale: string): string {
  return new Date(value).toLocaleTimeString(toIntlLocale(locale), { hour: "2-digit", minute: "2-digit" });
}

type LoadedCommunityBuild = {
  id: string;
  characterId: string;
  element: string | null;
  title: string;
  note: string | null;
  payload: CommunityBuildPayload;
  editableByMe: boolean;
};

function emptyWedgeSlots(max: number): WedgeSlotData[] {
  return Array.from({ length: max }, (_, index) => ({ position: index + 1, item: null, track: null }));
}

// `track` renseigné : un Track-Shift Module est posé sur la case ; null : aucun.
// L'utilisateur ne choisit pas la valeur, c'est toujours la polarité du Wedge posé
// (sinon le module est gaspillé : coût ×1,5 au lieu de ÷2). Le toggle dit
// seulement s'il y a un module.
// Une polarité universelle (-1) n'est pas une track valide (1-4) : on la passe à
// null pour ne jamais stocker ni publier une track hors bornes.
function normalizeTrack(value: number | null | undefined): number | null {
  return typeof value === "number" && value >= 1 && value <= 4 ? value : null;
}

/** Bascule le Track-Shift d'une case. La valeur est toujours la polarité du
 *  Wedge posé, elle ne peut pas être désalignée. */
function toggleSlotTrack(slots: WedgeSlotData[], position: number): WedgeSlotData[] {
  return slots.map((slot) => {
    if (slot.position !== position || !slot.item) return slot;
    return { ...slot, track: slot.track == null ? normalizeTrack(slot.item.polarity) : null };
  });
}

function draftKey(characterId: string, element: string | null): string {
  return `dna:builder:draft:${characterId}:${element ?? "default"}`;
}

function weaponPayloadEntry(
  entry: SlotEntry,
  config: WeaponWedgeConfig | undefined,
  potentialOrder: number[] | undefined,
) {
  const base = {
    itemId: entry.item.id,
    rank: entry.rank,
    ...(potentialOrder && hasCalamityPotentialTree(entry.item.id) ? { potentialOrder } : {}),
  };
  if (!config) return base;
  return {
    ...base,
    demonWedges: {
      slots: config.slots
        .filter((slot) => slot.item)
        .map((slot) => ({
          position: slot.position,
          itemId: slot.item!.id,
          track: normalizeTrack(slot.track),
        })),
      affinity: config.affinity,
    },
  };
}

function itemById(pool: DnaPickerItem[], id: string | null | undefined): DnaPickerItem | null {
  if (!id) return null;
  return pool.find((item) => item.id === id) ?? null;
}

function asElementKey(value: string | null | undefined): ElementKey | null {
  return value && value in ELEMENTS ? (value as ElementKey) : null;
}

// Le « centre » d'une arme est une affinité d'élément. On fabrique un faux
// item avec l'icône de l'élément pour réutiliser DnaDemonWedgeEditor tel quel.
function affinityCenterItem(affinity: ElementKey | null): DnaPickerItem | null {
  if (!affinity) return null;
  return { id: `affinity-${affinity}`, name: ELEMENTS[affinity].label, icon: ELEMENTS[affinity].icon, rarity: null, element: affinity, polarity: null };
}

// Choix d'affinité : mini-picker des 6 éléments (id = clé d'élément).
const ELEMENT_PICKER_ITEMS: DnaPickerItem[] = ELEMENT_KEYS.map((key) => ({
  id: key,
  name: ELEMENTS[key].label,
  icon: ELEMENTS[key].icon,
  rarity: null,
  element: key,
  polarity: null,
}));

export function CommunityBuildBuilderClient({
  options,
  isAuthenticated,
}: {
  options: BuilderOptions;
  isAuthenticated: boolean;
}) {
  const searchParams = useSearchParams();
  const t = useTranslations("builder");
  const tGame = useTranslations("gameCode");
  const confirmLeave = useLeaveSite();
  const locale = useLocale();
  // Libellés de Traits tirés des données du jeu, dans la langue de la page.
  const gameLang = toGameDataLangCode(toLocale(locale));
  const tTrait = useTranslations("genimonGuide");
  const STATS_POOL = useMemo<PriorityItem[]>(
    () => STAT_IDS.map((id) => ({ id, label: t(`statLabels.${id}`) })),
    [t],
  );
  const teamPool = useMemo<DnaPickerItem[]>(
    () =>
      options.characters.map((c) => ({
        id: c.id,
        name: c.name,
        icon: c.avatar ?? c.portrait ?? null,
        rarity: c.rarity ?? null,
        element: c.elements[0]?.key ?? c.element ?? null,
      })),
    [options.characters],
  );
  const roleLabel = (role: string) =>
    role === "Support" ? t("roleSupport") : role === "Heal" ? t("roleHeal") : role === "Tank" ? t("roleTank") : role;
  const firstCharacter = options.characters[0];
  const [characterId, setCharacterId] = useState(firstCharacter?.id ?? "");
  const selectedCharacter = useMemo(
    () => options.characters.find((character) => character.id === characterId) ?? firstCharacter,
    [characterId, firstCharacter, options.characters],
  );
  // Le picker propose les vraies compétences du perso ; repli générique borné
  // 1-3 si le kit n'est pas résolu.
  const SKILL_POOL = useMemo<PriorityItem[]>(() => {
    const skills = selectedCharacter?.skills ?? [];
    if (skills.length > 0) return skills.map((s) => ({ id: `skill-${s.index}`, label: s.name }));
    return [1, 2, 3].map((i) => ({ id: `skill-${i}`, label: t(`skillLabels.skill-${i}`) }));
  }, [selectedCharacter, t]);
  // Filtre des armes par types du perso (weaponTags), désactivé par défaut :
  // toutes les armes sont proposées, le toggle restreint.
  const [filterWeaponsByCharacter, setFilterWeaponsByCharacter] = useState(false);
  const { meleePool, rangedPool } = useMemo(() => {
    const tags = selectedCharacter?.weapons ?? [];
    const almighty = tags.includes("Almighty");
    const allowed = new Set(tags);
    const ok = (w: DnaPickerItem) =>
      !filterWeaponsByCharacter || almighty || !w.weaponType || allowed.has(w.weaponType);
    return {
      meleePool: options.weapons.filter((w) => w.weaponClass === "melee" && ok(w)),
      rangedPool: options.weapons.filter((w) => w.weaponClass === "ranged" && ok(w)),
    };
  }, [options.weapons, selectedCharacter, filterWeaponsByCharacter]);
  const [element, setElement] = useState<ElementKey | null>(selectedCharacter?.elements[0]?.key ?? null);

  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [meleeWeapons, setMeleeWeapons] = useState<SlotEntry[]>([]);
  // DW configurés par arme (toggle à activer, puis éditeur propre au build).
  const [weaponWedges, setWeaponWedges] = useState<Record<string, WeaponWedgeConfig>>({});
  /** Arme dont on configure les Demon Wedges dans la modale (null = fermée). */
  const [wedgeModalWeapon, setWedgeModalWeapon] = useState<string | null>(null);
  /** Chemin de Potentiel par arme de calamité (clé = itemId), saisi à la demande. */
  const [potentialPaths, setPotentialPaths] = useState<Record<string, number[]>>({});
  /** Arme de calamité dont on choisit le chemin dans la fenêtre (null = fermée). */
  const [potentialModalWeapon, setPotentialModalWeapon] = useState<string | null>(null);
  const [rangedWeapons, setRangedWeapons] = useState<SlotEntry[]>([]);
  const [genimons, setGenimons] = useState<SlotEntry[]>([]);
  /** Les 29 Traits, groupés par catégorie du jeu. Ne dépend que de la langue. */
  const traitGroups = useMemo<DnaTraitCategoryGroup[]>(
    () =>
      TRAIT_CATEGORIES.map((category) => ({
        category,
        label: tTrait(`category_${category}`),
        icon: categoryIconSrc(category),
        traits: getTraitsByCategory(category, gameLang)
          .map((trait) => resolveBuildTrait(trait.key, gameLang))
          .filter((trait): trait is NonNullable<typeof trait> => trait !== null),
      })).filter((group) => group.traits.length > 0),
    [gameLang, tTrait],
  );
  const traitByKey = useMemo(
    () => new Map(traitGroups.flatMap((group) => group.traits).map((trait) => [trait.key, trait])),
    [traitGroups],
  );

  /** Traits choisis par géniemon (clé = itemId), sur le modèle de `weaponWedges`. */
  const [genimonTraits, setGenimonTraits] = useState<Record<string, string[]>>({});
  /** Géniemon dont on choisit les Traits dans la modale (null = fermée). */
  const [traitModalGenimon, setTraitModalGenimon] = useState<string | null>(null);
  const [demonSlots, setDemonSlots] = useState<WedgeSlotData[]>(() => emptyWedgeSlots(8));
  const [centerItem, setCenterItem] = useState<DnaPickerItem | null>(null);
  /** Track-Shift du centre (slot 09) : la polarité de la pièce centrale, ou null. */
  const [centerTrack, setCenterTrack] = useState<number | null>(null);
  const [consonanceSlots, setConsonanceSlots] = useState<WedgeSlotData[]>(() => emptyWedgeSlots(4));
  const [statsPriority, setStatsPriority] = useState<PriorityItem[]>(STATS_POOL.slice(0, 3));
  const [skillPriority, setSkillPriority] = useState<PriorityItem[]>([SKILL_POOL[2], SKILL_POOL[0]]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [tags, setTags] = useState<BuildTag[]>([]);
  const [canShareNative, setCanShareNative] = useState(false);
  const [editing, setEditing] = useState<EditingTarget>(null);
  const [status, setStatus] = useState<DraftState>("idle");
  const [savedAt, setSavedAt] = useState<string | undefined>();
  const [reconcile, setReconcile] = useState<ReconcileState>(null);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();
  const [publishing, setPublishing] = useState(false);
  const [editingBuildId, setEditingBuildId] = useState<string | null>(null);
  /** Fenêtre d'import du code du jeu, et ce qu'elle importe (null = fermée). */
  const [gameImportTarget, setGameImportTarget] = useState<GameCodeImportTarget | null>(null);
  /** Réussite de l'import, affichée là où les pièces ont été posées. */
  // Où afficher le message d'import : sous les Demon Wedges du personnage, de la
  // consonance, ou dans la fenêtre d'une arme (son ID).
  const [gameImportNotice, setGameImportNotice] = useState<{ scope: string; text: string } | null>(null);
  const demonPanelRef = useRef<HTMLDivElement>(null);
  const consonancePanelRef = useRef<HTMLDivElement>(null);
  const canPortal = useSyncExternalStore(subscribeMounted, () => true, () => false);
  const hydratedRef = useRef(false);
  const loadedSharedBuildRef = useRef<string | null>(null);
  const loadedShareParamRef = useRef(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const importFormatRef = useRef<"json" | "xml">("json");
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogA11y(panelRef, { open: Boolean(editing), onClose: () => setEditing(null) });

  const activeElement = element ?? selectedCharacter?.elements[0]?.key ?? null;
  const accentHex = activeElement ? ELEMENTS[activeElement].hex : "#c2a86a";
  const consonanceWeapon = activeElement ? selectedCharacter?.consonanceByElement[activeElement] ?? null : null;
  const key = selectedCharacter ? draftKey(selectedCharacter.id, activeElement) : "";
  // Le picker ne propose que ce que la case accepte, avec les mêmes règles que
  // l'import et le serveur (wedge-rules) : pool personnage, élément du build,
  // centre réservé aux Feathered Serpent's.
  const centerMods = useMemo(
    () => options.mods.filter((item) => item.wedge && canEquipAsCenter(item.wedge, activeElement)),
    [options.mods, activeElement],
  );
  const characterMods = useMemo(
    () => options.mods.filter((item) => item.wedge && canEquipOnCharacter(item.wedge, activeElement)),
    [options.mods, activeElement],
  );

  // Code communautaire du jeu : ce que le builder exporte, et ce qu'un code
  // collé y posera (voir lib/community-builds/game-code).
  const characterCode = selectedCharacter
    ? characterGameCode(
        (activeElement ? selectedCharacter.gameCharIds[activeElement] : undefined) ?? selectedCharacter.charId,
        demonSlots.map((slot) => ({ position: slot.position, itemId: slot.item?.id })),
        centerItem?.id,
      )
    : null;
  const consonanceCode = consonanceWeapon ? consonanceGameCode(consonanceSlots.map((slot) => slot.item?.id)) : null;
  const gameImportContext = useMemo<GameCodeImportContext>(
    () => ({
      characters: options.characters,
      weapons: options.weapons,
      mods: options.mods,
      weaponWedges: options.weaponWedges,
      characterId: selectedCharacter?.id ?? "",
      element: activeElement,
    }),
    [options, selectedCharacter, activeElement],
  );

  function isWeaponListFull(weapon: DnaPickerItem): boolean {
    const list = weapon.weaponClass === "melee" ? meleeWeapons : rangedWeapons;
    return !list.some((entry) => entry.item.id === weapon.id) && list.length >= 3;
  }

  function applyGameCodeImport(result: GameCodeImportResult) {
    // Un ensemble importé remplace l'ensemble en place, comme en jeu. Le code ne
    // dit rien des Track-Shift Modules : aucune piste posée.
    const slots = emptyWedgeSlots(8).map((slot) => {
      const found = result.slots.find((entry) => entry.position === slot.position);
      return found ? { position: slot.position, item: found.item, track: null } : slot;
    });
    if (result.status === "character") {
      setDemonSlots(slots);
      setCenterItem(result.center);
      setCenterTrack(null);
      // Importé depuis la fenêtre d'une arme ou le panneau Import / Export : on
      // ramène le joueur sur les pièces qu'il vient de poser.
      setWedgeModalWeapon(null);
      setGameImportNotice({ scope: "character", text: tGame("imported") });
      window.setTimeout(() => demonPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } else if (result.status === "consonance") {
      setConsonanceSlots(slots.slice(0, 4));
      setWedgeModalWeapon(null);
      setGameImportNotice({ scope: "consonance", text: tGame("importedConsonance", { name: result.weapon.name }) });
      window.setTimeout(() => consonancePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } else {
      const weapon = result.weapon;
      const setList = weapon.weaponClass === "melee" ? setMeleeWeapons : setRangedWeapons;
      setList((list) =>
        list.some((entry) => entry.item.id === weapon.id)
          ? list
          : [...list, { item: weapon, rank: list.length === 0 ? "best" : "alternative" }],
      );
      setWeaponWedges((prev) => ({ ...prev, [weapon.id]: { slots, affinity: prev[weapon.id]?.affinity ?? null } }));
      // Les pièces d'une arme vivent dans sa fenêtre : on l'ouvre pour les montrer.
      setWedgeModalWeapon(weapon.id);
      setGameImportNotice({ scope: weapon.id, text: tGame("importedWeapon", { name: weapon.name }) });
    }
    captureAnalytics("game_code_imported", { kind: result.status, character: selectedCharacter?.id ?? null });
  }

  function openGameImport(target: GameCodeImportTarget) {
    setGameImportNotice(null);
    setGameImportTarget(target);
  }

  function switchToCodeCharacter(nextCharacterId: string, nextElement: ElementKey | null) {
    if (nextCharacterId !== selectedCharacter?.id) selectCharacter(nextCharacterId);
    setElement(nextElement);
  }

  /** Pièces proposées pour la case en cours, sans les doublons que le jeu interdit. */
  function wedgePoolFor(target: NonNullable<EditingTarget>): DnaPickerItem[] {
    if (target.kind === "demon") {
      const placedElsewhere = new Set(
        demonSlots.filter((slot) => slot.position !== target.position && slot.item).map((slot) => slot.item!.id),
      );
      return characterMods.filter((item) => item.wedge?.stackable || !placedElsewhere.has(item.id));
    }
    if (target.kind === "weaponWedge") {
      const pool = target.weaponClass === "melee" ? options.weaponWedges.melee : options.weaponWedges.ranged;
      const placedElsewhere = new Set(
        (weaponWedges[target.weaponId]?.slots ?? [])
          .filter((slot) => slot.position !== target.position && slot.item)
          .map((slot) => slot.item!.id),
      );
      return pool.filter((item) => !placedElsewhere.has(item.id));
    }
    return options.mods;
  }

  /**
   * Choisir un perso marque le vrai début d'un build. On le mesure pour donner
   * un dénominateur à `build_published` : sinon, impossible de savoir si
   * personne n'essaie ou si les gens abandonnent en route.
   */
  function selectCharacter(nextCharacterId: string) {
    const nextCharacter = options.characters.find((character) => character.id === nextCharacterId);
    setEditingBuildId(null);
    setCharacterId(nextCharacterId);
    setElement(nextCharacter?.elements[0]?.key ?? null);
    captureAnalytics("build_started", {
      character: nextCharacterId,
      element: nextCharacter?.elements[0]?.key ?? null,
    });
  }

  useEffect(() => {
    if (!selectedCharacter) return;
    const allowed = selectedCharacter.elements.map((item) => item.key);
    if (!activeElement || !allowed.includes(activeElement)) {
      setElement(allowed[0] ?? null);
    }
  }, [activeElement, selectedCharacter]);

  const payload = useMemo<CommunityBuildPayload>(
    () => ({
      weapons: {
        melee: meleeWeapons.map((e) => weaponPayloadEntry(e, weaponWedges[e.item.id], potentialPaths[e.item.id])),
        ranged: rangedWeapons.map((e) => weaponPayloadEntry(e, weaponWedges[e.item.id], potentialPaths[e.item.id])),
      },
      demonWedges: {
        slots: demonSlots
          .filter((slot) => slot.item)
          .map((slot) => ({
            position: slot.position,
            itemId: slot.item!.id,
            track: normalizeTrack(slot.track),
          })),
        centerItemId: centerItem?.id ?? null,
        centerTrack: centerItem ? normalizeTrack(centerTrack) : null,
        affinity: activeElement,
      },
      genimon: genimons.map((entry) => ({
        itemId: entry.item.id,
        rank: entry.rank,
        // Nettoyé ici aussi : le serveur revérifie, mais un brouillon peut
        // traîner des clés d'une créature qu'on a changée depuis.
        traits: sanitizeTraitKeys(entry.item.id, genimonTraits[entry.item.id]),
      })),
      consonanceWeapon: consonanceWeapon
        ? { slots: consonanceSlots.filter((slot) => slot.item).map((slot) => slot.item!.id) }
        : null,
      statsPriority: statsPriority.map((item) => item.id) as CommunityBuildPayload["statsPriority"],
      skillPriority: skillPriority.map((item, index) => ({
        skillName: item.label,
        skillIndex: Number(item.id.replace("skill-", "")),
        priority: index + 1,
      })),
      team: team.map((member) => ({ characterId: member.character.id, role: member.role })),
      tags,
    }),
    [
      activeElement,
      centerItem,
      centerTrack,
      consonanceSlots,
      genimonTraits,
      consonanceWeapon,
      demonSlots,
      genimons,
      meleeWeapons,
      potentialPaths,
      rangedWeapons,
      weaponWedges,
      skillPriority,
      statsPriority,
      team,
      tags,
    ],
  );

  function applyPayload(next: CommunityBuildPayload) {
    setMeleeWeapons(
      next.weapons.melee
        .map((entry) => {
          const item = itemById(options.weapons, entry.itemId);
          return item ? { item, rank: entry.rank } : null;
        })
        .filter((entry): entry is SlotEntry => entry !== null),
    );
    setRangedWeapons(
      next.weapons.ranged
        .map((entry) => {
          const item = itemById(options.weapons, entry.itemId);
          return item ? { item, rank: entry.rank } : null;
        })
        .filter((entry): entry is SlotEntry => entry !== null),
    );
    const nextWeaponWedges: Record<string, WeaponWedgeConfig> = {};
    for (const entry of [...next.weapons.melee, ...next.weapons.ranged]) {
      if (!entry.demonWedges) continue;
      const slots = emptyWedgeSlots(8).map((slot) => {
        const found = entry.demonWedges!.slots.find((s) => s.position === slot.position);
        const item = itemById(options.mods, found?.itemId);
        return found && item ? { position: slot.position, item, track: normalizeTrack(found.track) } : slot;
      });
      nextWeaponWedges[entry.itemId] = { slots, affinity: asElementKey(entry.demonWedges.affinity) };
    }
    setWeaponWedges(nextWeaponWedges);
    setPotentialPaths(
      Object.fromEntries(
        [...next.weapons.melee, ...next.weapons.ranged]
          .filter((entry) => entry.potentialOrder && entry.potentialOrder.length > 0)
          .map((entry) => [entry.itemId, entry.potentialOrder!]),
      ),
    );
    setGenimons(
      next.genimon
        .map((entry) => {
          const item = itemById(options.genimons, entry.itemId);
          return item ? { item, rank: entry.rank } : null;
        })
        .filter((entry): entry is SlotEntry => entry !== null),
    );
    setGenimonTraits(
      Object.fromEntries(next.genimon.map((entry) => [entry.itemId, sanitizeTraitKeys(entry.itemId, entry.traits)])),
    );
    setDemonSlots(
      emptyWedgeSlots(8).map((slot) => {
        const found = next.demonWedges.slots.find((entry) => entry.position === slot.position);
        const item = itemById(options.mods, found?.itemId);
        return found && item ? { position: slot.position, item, track: normalizeTrack(found.track) } : slot;
      }),
    );
    const nextCenterItem = itemById(options.mods, next.demonWedges.centerItemId);
    const validCenter = nextCenterItem && isCenterDemonWedgeItemId(nextCenterItem.id) ? nextCenterItem : null;
    setCenterItem(validCenter);
    setCenterTrack(validCenter ? normalizeTrack(next.demonWedges.centerTrack) : null);
    setConsonanceSlots(
      emptyWedgeSlots(4).map((slot) => {
        const id = next.consonanceWeapon?.slots[slot.position - 1];
        const item = itemById(options.mods, id);
        return item ? { position: slot.position, item, track: null } : slot;
      }),
    );
    setStatsPriority(
      next.statsPriority
        .map((id) => STATS_POOL.find((item) => item.id === id))
        .filter((item): item is PriorityItem => item !== undefined),
    );
    setSkillPriority(
      next.skillPriority
        .sort((a, b) => a.priority - b.priority)
        .map((entry) => SKILL_POOL.find((item) => item.label === entry.skillName || item.id === `skill-${entry.skillIndex}`))
        .filter((item): item is PriorityItem => item !== undefined),
    );
    setTeam(
      next.team
        .map((entry) => {
          const character = teamPool.find((c) => c.id === entry.characterId);
          return character ? { character, role: entry.role } : null;
        })
        .filter((member): member is TeamMember => member !== null),
    );
    setTags(next.tags ?? []);
  }

  useEffect(() => {
    hydratedRef.current = false;
    setTitle("");
    setNote("");
    setMeleeWeapons([]);
    setRangedWeapons([]);
    setWeaponWedges({});
    setPotentialPaths({});
    setGenimons([]);
    setGenimonTraits({});
    setDemonSlots(emptyWedgeSlots(8));
    setCenterItem(null);
    setCenterTrack(null);
    setConsonanceSlots(emptyWedgeSlots(4));
    setStatsPriority(STATS_POOL.slice(0, 3));
    setSkillPriority([SKILL_POOL[2], SKILL_POOL[0]]);
    setTeam([]);
    setTags([]);
    setStatus("idle");
    setSavedAt(undefined);
    setReconcile(null);
    setMessage(null);

    if (key) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        try {
          const stored = JSON.parse(raw) as StoredDraft;
          setTitle(stored.title ?? "");
          setNote(stored.note ?? "");
          applyPayload(stored.payload);
          setStatus("saved");
          setSavedAt(fmtDraftTime(stored.updatedAt, locale));
        } catch {
          setStatus("error");
        }
      }
    }

    window.setTimeout(() => {
      hydratedRef.current = true;
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Réconciliation local/serveur (§3.5), à l'ouverture et à la connexion. Seul
  // le serveur a un brouillon : on le charge. Seul le local : on propose de le
  // synchroniser. Les deux diffèrent (on compare le contenu, pas les dates) :
  // on demande lequel reprendre.
  useEffect(() => {
    if (!selectedCharacter || !key || !isAuthenticated) return;
    if (searchParams.get("editBuildId") || searchParams.get("importBuildId")) return;

    let localDraft: StoredDraft | null = null;
    try {
      const raw = window.localStorage.getItem(key);
      localDraft = raw ? (JSON.parse(raw) as StoredDraft) : null;
    } catch {
      localDraft = null;
    }

    let cancelled = false;
    const params = new URLSearchParams({ characterId: selectedCharacter.id });
    if (activeElement) params.set("element", activeElement);
    fetch(`/api/drafts?${params.toString()}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled) return;
        const server: ServerDraft | null = data?.draft ?? null;
        if (!server) {
          if (localDraft) setReconcile({ kind: "import", local: localDraft });
          return;
        }
        if (!localDraft) {
          applyStoredDraft(server);
          return;
        }
        if (!sameDraftContent(localDraft, server)) {
          setReconcile({ kind: "conflict", local: localDraft, server });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isAuthenticated, selectedCharacter, activeElement]);

  useEffect(() => {
    const editBuildId = searchParams.get("editBuildId");
    const importBuildId = searchParams.get("importBuildId");
    const mode = editBuildId ? "edit" : importBuildId ? "import" : null;
    const buildId = editBuildId ?? importBuildId;
    if (!mode || !buildId) return;

    const loadKey = `${mode}:${buildId}`;
    if (loadedSharedBuildRef.current === loadKey) return;
    loadedSharedBuildRef.current = loadKey;

    let cancelled = false;
    setMessage(mode === "edit" ? t("editLoading") : t("baseLoadingMsg"));

    fetch(`/api/builds/${buildId}`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? t("loadFailed"));
        return data.build as LoadedCommunityBuild;
      })
      .then((build) => {
        if (cancelled) return;
        if (mode === "edit" && !build.editableByMe) {
          setMessage(t("cannotEdit"));
          return;
        }

        const targetCharacter = options.characters.find((character) => character.id === build.characterId);
        if (!targetCharacter) {
          setMessage(t("characterMissing"));
          return;
        }

        const nextElement = asElementKey(build.element) ?? targetCharacter.elements[0]?.key ?? null;
        const nextTitle = mode === "import" ? `Copie - ${build.title}`.slice(0, 60) : build.title;
        const updatedAt = new Date().toISOString();
        const importedDraft: StoredDraft = {
          title: nextTitle,
          note: build.note ?? "",
          payload: build.payload,
          updatedAt,
        };

        window.localStorage.setItem(draftKey(build.characterId, nextElement), JSON.stringify(importedDraft));
        hydratedRef.current = false;
        setEditingBuildId(mode === "edit" ? build.id : null);
        setCharacterId(build.characterId);
        setElement(nextElement);
        setTitle(nextTitle);
        setNote(build.note ?? "");
        applyPayload(build.payload);
        setStatus("saved");
        setSavedAt(fmtDraftTime(updatedAt, locale));
        window.setTimeout(() => {
          if (cancelled) return;
          hydratedRef.current = true;
          setMessage(mode === "edit" ? t("editModeActive") : t("baseLoaded"));
        }, 0);
      })
      .catch((error: Error) => {
        if (!cancelled) setMessage(error.message || t("loadFailed"));
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, options.characters]);

  useEffect(() => {
    if (!hydratedRef.current || !selectedCharacter || !key) return;
    setStatus("dirty");
    const handle = window.setTimeout(async () => {
      const updatedAt = new Date().toISOString();
      const stored: StoredDraft = { title, note, payload, updatedAt };
      window.localStorage.setItem(key, JSON.stringify(stored));

      if (!isAuthenticated) {
        setStatus("saved");
        setSavedAt(fmtDraftTime(updatedAt, locale));
        return;
      }

      setStatus("saving");
      const response = await fetch("/api/drafts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: selectedCharacter.id,
          element: activeElement,
          title: title || null,
          note: note || null,
          payload,
        }),
      });

      setStatus(response.ok ? "saved" : "error");
      if (response.ok) {
        setSavedAt(fmtDraftTime(updatedAt, locale));
      }
    }, 850);

    return () => window.clearTimeout(handle);
  }, [activeElement, isAuthenticated, key, locale, note, payload, selectedCharacter, title]);

  useEffect(() => {
    setCanShareNative(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  // Si l'URL contient ?b=<build>, on pré-remplit le builder.
  useEffect(() => {
    if (loadedShareParamRef.current) return;
    const param = searchParams.get("b");
    if (!param) return;
    loadedShareParamRef.current = true;
    const result = decodeBuildParam(param, options);
    if (!result.ok) {
      setMessage(result.errors[0] ?? t("loadFailed"));
      return;
    }
    const data = result.data;
    const targetCharacter = options.characters.find((c) => c.id === data.characterId);
    if (!targetCharacter) {
      setMessage(t("characterMissing"));
      return;
    }
    const nextElement = asElementKey(data.element) ?? targetCharacter.elements[0]?.key ?? null;
    const updatedAt = new Date().toISOString();
    const importedDraft: StoredDraft = { title: data.title, note: data.note ?? "", payload: data.payload, updatedAt };
    window.localStorage.setItem(draftKey(data.characterId, nextElement), JSON.stringify(importedDraft));
    hydratedRef.current = false;
    setEditingBuildId(null);
    setCharacterId(data.characterId);
    setElement(nextElement);
    setTitle(data.title);
    setNote(data.note ?? "");
    applyPayload(data.payload);
    setStatus("saved");
    window.setTimeout(() => {
      hydratedRef.current = true;
      setMessage(t("baseLoaded"));
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, options]);

  function shareUrlValue(): string | null {
    const exported = currentExport();
    if (!exported) return null;
    return `${window.location.origin}${window.location.pathname}?b=${encodeBuildParam(exported)}`;
  }

  function shareMessage(): string {
    return t("shareText", { character: selectedCharacter?.name ?? "" });
  }

  async function copyShareLink() {
    const url = shareUrlValue();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t("shareLinkCopied"));
      captureAnalytics("build_shared", { source: "builder", method: "copy" });
    } catch {
      setMessage(url);
    }
  }

  async function openShare(href: string, method: "x" | "facebook" | "reddit") {
    if (!(await confirmLeave(href))) return;
    // Avec `noopener`, window.open peut renvoyer null même si la fenêtre
    // s'ouvre : on ne peut pas distinguer un partage d'un popup bloqué.
    window.open(href, "_blank", "noopener,noreferrer");
    captureAnalytics("build_shared", { source: "builder", method });
  }

  function shareToX() {
    const url = shareUrlValue();
    if (url) {
      void openShare(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareMessage())}&url=${encodeURIComponent(url)}`,
        "x",
      );
    }
  }

  function shareToFacebook() {
    const url = shareUrlValue();
    if (url) void openShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "facebook");
  }

  function shareToReddit() {
    const url = shareUrlValue();
    if (url) {
      void openShare(
        `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(shareMessage())}`,
        "reddit",
      );
    }
  }

  async function shareNative() {
    const url = shareUrlValue();
    if (!url) return;
    try {
      await navigator.share({ title: shareMessage(), text: shareMessage(), url });
      captureAnalytics("build_shared", { source: "builder", method: "native" });
    } catch {
      /* annulé par l'utilisateur */
    }
  }

  function pickTeammate(item: DnaPickerItem) {
    setTeam((current) =>
      current.length >= 3 || current.some((member) => member.character.id === item.id)
        ? current
        : [...current, { character: item, role: DEFAULT_ROLE }],
    );
    setEditing(null);
  }

  function pickMod(item: DnaPickerItem) {
    if (!editing) return;
    if (editing.kind === "center") {
      if (!isCenterDemonWedgeItemId(item.id)) {
        setMessage(t("centerModError"));
        return;
      }
      setCenterItem(item);
      // Comme sur une case : le module reste posé, sa piste suit la nouvelle pièce.
      setCenterTrack((track) => (track == null ? null : normalizeTrack(item.polarity)));
    } else if (editing.kind === "demon") {
      setDemonSlots((slots) =>
        slots.map((slot) =>
          slot.position === editing.position ? { ...slot, item, track: slot.track == null ? null : normalizeTrack(item.polarity) } : slot,
        ),
      );
    } else if (editing.kind === "consonance") {
      setConsonanceSlots((slots) =>
        slots.map((slot) =>
          slot.position === editing.position ? { ...slot, item, track: slot.track == null ? null : normalizeTrack(item.polarity) } : slot,
        ),
      );
    } else if (editing.kind === "weaponWedge") {
      const target = editing;
      setWeaponWedges((prev) => {
        const current = prev[target.weaponId] ?? { slots: emptyWedgeSlots(8), affinity: null };
        return {
          ...prev,
          [target.weaponId]: {
            ...current,
            slots: current.slots.map((slot) =>
              slot.position === target.position ? { ...slot, item, track: slot.track == null ? null : normalizeTrack(item.polarity) } : slot,
            ),
          },
        };
      });
    }
    setEditing(null);
  }

  function pickAffinity(item: DnaPickerItem) {
    if (editing?.kind !== "weaponAffinity") return;
    const target = editing;
    const affinity = asElementKey(item.id);
    setWeaponWedges((prev) => {
      const current = prev[target.weaponId] ?? { slots: emptyWedgeSlots(8), affinity: null };
      return { ...prev, [target.weaponId]: { ...current, affinity } };
    });
    setEditing(null);
  }

  function applyStoredDraft(draft: { title?: string | null; note?: string | null; payload: CommunityBuildPayload; updatedAt: string }) {
    hydratedRef.current = false;
    setTitle(draft.title ?? "");
    setNote(draft.note ?? "");
    applyPayload(draft.payload);
    setStatus("saved");
    setSavedAt(fmtDraftTime(draft.updatedAt, locale));
    window.setTimeout(() => {
      hydratedRef.current = true;
    }, 0);
  }

  async function pushLocalToServer(draft: StoredDraft) {
    if (!selectedCharacter) return;
    setStatus("saving");
    const response = await fetch("/api/drafts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterId: selectedCharacter.id,
        element: activeElement,
        title: draft.title || null,
        note: draft.note || null,
        payload: draft.payload,
      }),
    });
    setStatus(response.ok ? "saved" : "error");
  }

  async function loadServerDraft() {
    if (!selectedCharacter) return;
    setEditingBuildId(null);
    const params = new URLSearchParams({ characterId: selectedCharacter.id });
    if (activeElement) params.set("element", activeElement);
    const response = await fetch(`/api/drafts?${params.toString()}`);
    if (!response.ok) {
      setMessage(t("serverDraftLoadError"));
      return;
    }
    const data = await response.json();
    if (!data.draft) {
      setMessage(t("noServerDraft"));
      return;
    }
    applyStoredDraft(data.draft as ServerDraft);
  }

  async function publishBuild() {
    if (!selectedCharacter) return;
    setPublishing(true);
    setMessage(null);
    const isUpdating = Boolean(editingBuildId);
    const response = await fetch(isUpdating ? `/api/builds/${editingBuildId}` : "/api/builds", {
      method: isUpdating ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        isUpdating
          ? {
              title,
              note: note || null,
              payload,
            }
          : {
              characterId: selectedCharacter.id,
              element: activeElement,
              title,
              note: note || null,
              payload,
            },
      ),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      setPublishing(false);
      // Publication refusée : tout le travail est fait et rien n'est enregistré,
      // on veut le savoir. Le motif vient du serveur, pas d'un texte saisi.
      captureAnalytics("build_publish_failed", {
        reason: typeof data.error === "string" ? data.error : "unknown",
        updating: isUpdating,
      });
      setMessage(data.error ?? t("publishFailed"));
      return;
    }

    if (!isUpdating) window.localStorage.removeItem(key);
    if (!isUpdating && isAuthenticated) {
      const params = new URLSearchParams({ characterId: selectedCharacter.id });
      if (activeElement) params.set("element", activeElement);
      void fetch(`/api/drafts?${params.toString()}`, { method: "DELETE" });
    }
    setStatus("saved");
    setMessage(isUpdating ? t("buildUpdated") : t("buildPublished"));
    if (!isUpdating) captureAnalytics("build_published", { source: "builder" });

    // On emmène l'auteur sur son build, sinon il croit que rien ne s'est passé.
    const createdId = (data as { build?: { id?: string } }).build?.id ?? editingBuildId;
    if (createdId) {
      setPublishing(true);            // garde le voile jusqu'à la navigation
      router.push(`/builds/${createdId}`);
    }
  }

  function currentExport() {
    if (!selectedCharacter) return null;

    try {
      const exported = createCommunityBuildExport({
        characterId: selectedCharacter.id,
        element: activeElement,
        title: title || `${selectedCharacter.name} build`,
        note,
        payload,
      });
      const validated = validateCommunityBuildExport(exported, options);
      if (!validated.ok) {
        setMessage(validated.errors.slice(0, 3).join(" "));
        return null;
      }

      return validated.data;
    } catch {
      setMessage(t("exportFailed"));
      return null;
    }
  }

  function downloadBuild(format: "json" | "xml") {
    const exported = currentExport();
    if (!exported) return;

    const text = format === "json" ? serializeBuildJson(exported) : serializeBuildXml(exported);
    const blob = new Blob([text], {
      type: format === "json" ? "application/json;charset=utf-8" : "application/xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${exported.characterId}-${exported.element ?? "build"}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage(t("exportReady", { format: format.toUpperCase() }));
  }

  function openImport(format: "json" | "xml") {
    setEditingBuildId(null);
    importFormatRef.current = format;
    importInputRef.current?.click();
  }

  async function importBuild(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    if (!file) return;

    const format = importFormatRef.current;
    const text = await file.text();
    const parsed =
      format === "json" ? parseBuildJsonText(text, options) : parseBuildXmlText(text, options);

    if (!parsed.ok) {
      // Le détail technique (en français, côté code) part en console ; le
      // visiteur reçoit un message dans sa langue.
      console.warn("[builder] import refusé :", parsed.errors);
      setMessage(t("importInvalid"));
      return;
    }

    const imported = parsed.data;
    const updatedAt = new Date().toISOString();
    const importedDraft: StoredDraft = {
      title: imported.title,
      note: imported.note ?? "",
      payload: imported.payload,
      updatedAt,
    };

    window.localStorage.setItem(draftKey(imported.characterId, imported.element), JSON.stringify(importedDraft));
    hydratedRef.current = false;
    setEditingBuildId(null);
    setCharacterId(imported.characterId);
    setElement(imported.element);
    setTitle(imported.title);
    setNote(imported.note ?? "");
    applyPayload(imported.payload);
    setStatus("saved");
    setSavedAt(fmtDraftTime(updatedAt, locale));
    setMessage(t("buildImported"));
    window.setTimeout(() => {
      hydratedRef.current = true;
    }, 0);
  }

  if (!selectedCharacter) {
    return <DnaPanel className="p-5 text-parch">{t("noCharacters")}</DnaPanel>;
  }

  return (
    <div className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("character")}</DnaSectionLabel>
          <div className="mt-3 flex flex-col gap-4">
            <BuilderCharacterPicker
              characters={options.characters}
              value={selectedCharacter.id}
              onChange={selectCharacter}
              statusNode={<DnaDraftStatus state={status} savedAt={savedAt} />}
            />

            {selectedCharacter.elements.length > 1 ? (
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="font-caps text-[0.62rem] uppercase tracking-[0.16em] text-gold">{t("element")}</span>
                <DnaSegmented
                  value={activeElement ?? selectedCharacter.elements[0].key}
                  onChange={(value) => {
                    setEditingBuildId(null);
                    setElement(value as ElementKey);
                  }}
                  options={selectedCharacter.elements.map((item) => ({
                    value: item.key,
                    label: item.label,
                  }))}
                />
              </div>
            ) : null}
          </div>
        </DnaPanel>

        {reconcile ? (
          <DnaPanel className="border-gold/40 p-4">
            {reconcile.kind === "conflict" ? (
              <div className="flex flex-col gap-2">
                <p className="font-sans text-sm text-parch">{t("conflictPrompt")}</p>
                <div className="flex flex-wrap gap-2">
                  <DnaButton
                    variant="gold"
                    onClick={() => {
                      applyStoredDraft(reconcile.server);
                      setReconcile(null);
                    }}
                  >
                    {t("accountVersion", { time: fmtDraftTime(reconcile.server.updatedAt, locale) })}
                  </DnaButton>
                  <DnaButton
                    variant="ghost"
                    onClick={() => {
                      void pushLocalToServer(reconcile.local);
                      setReconcile(null);
                    }}
                  >
                    {t("thisDevice", { time: fmtDraftTime(reconcile.local.updatedAt, locale) })}
                  </DnaButton>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-sans text-sm text-parch">{t("localDraftUnsynced")}</p>
                <div className="flex gap-2">
                  <DnaButton
                    variant="gold"
                    onClick={() => {
                      void pushLocalToServer(reconcile.local);
                      setReconcile(null);
                    }}
                  >
                    {t("syncDraft")}
                  </DnaButton>
                  <DnaButton variant="ghost" onClick={() => setReconcile(null)}>
                    {t("ignore")}
                  </DnaButton>
                </div>
              </div>
            )}
          </DnaPanel>
        ) : null}

        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("identity")}</DnaSectionLabel>
          <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <div>
              <DnaField
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={60}
                placeholder={t("namePlaceholder")}
                wrapClassName="w-full"
              />
              <p className="mt-1 text-right font-sans text-[0.68rem] text-muted-2">{title.trim().length}/60</p>
            </div>
            <label className="flex flex-col gap-1">
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={200}
                placeholder={t("notePlaceholder")}
                className="min-h-20 w-full min-w-0 resize-y border border-white/20 bg-ink/70 px-3 py-2 font-sans text-sm text-parch outline-none placeholder:text-muted-2 focus:border-gold"
              />
              <span className="self-end font-sans text-[0.68rem] text-muted-2">{note.trim().length}/200</span>
            </label>
          </div>
        </DnaPanel>

        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("categories")}</DnaSectionLabel>
          <div className="mt-3 flex flex-wrap gap-2">
            {BUILD_TAGS.map((tag) => {
              const active = tags.includes(tag);
              return (
                <DnaChip
                  key={tag}
                  selected={active}
                  onClick={() => setTags((current) => (active ? current.filter((value) => value !== tag) : [...current, tag]))}
                >
                  {t(`tagLabels.${tag}`)}
                </DnaChip>
              );
            })}
          </div>
        </DnaPanel>

        <DnaPanel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DnaSectionLabel>{t("weapons")}</DnaSectionLabel>
            <label className="flex items-center gap-2 text-xs text-muted">
              <span>{t("filterByCharacter")}</span>
              <DnaSwitch
                checked={filterWeaponsByCharacter}
                aria-label={t("filterByCharacter")}
                onChange={setFilterWeaponsByCharacter}
              />
            </label>
          </div>
          <div className="mt-3 grid gap-4 xl:grid-cols-2">
            <div>
              <p className="mb-2 font-caps text-[0.62rem] uppercase tracking-[0.16em] text-muted">{t("melee")}</p>
              <DnaSlotRow entries={meleeWeapons} pool={meleePool} max={3} label={t("pickMeleeWeapon")} onChange={setMeleeWeapons} />
            </div>
            <div>
              <p className="mb-2 font-caps text-[0.62rem] uppercase tracking-[0.16em] text-muted">{t("ranged")}</p>
              <DnaSlotRow entries={rangedWeapons} pool={rangedPool} max={3} label={t("pickRangedWeapon")} onChange={setRangedWeapons} />
            </div>
          </div>
          {/* Les armes choisies disent d'elles-mêmes quelle maîtrise supplémentaire débloquer. */}
          {selectedCharacter && meleeWeapons.length + rangedWeapons.length > 0 ? (
            <BuildProficiencyAdvice
              charId={selectedCharacter.charId}
              suggestions={suggestProficienciesFor(
                selectedCharacter.charId,
                [...meleeWeapons, ...rangedWeapons].map((entry) => ({
                  itemId: entry.item.id,
                  name: entry.item.name,
                  rank: entry.rank,
                  tag: entry.item.weaponType ?? null,
                  calamity: entry.item.calamity ?? false,
                })),
              )}
              lang={gameLang}
            />
          ) : null}
          {(() => {
            const selected = [...meleeWeapons, ...rangedWeapons];
            if (selected.length === 0) return null;
            return (
              <div className="mt-5 border-t border-white/8 pt-4">
                <p className="mb-3 max-w-prose text-xs leading-relaxed text-muted">
                  {t("weaponWedgesHelp")}
                </p>
                <div className="flex flex-col gap-2">
                  {selected.map((e) => {
                    const config = weaponWedges[e.item.id];
                    const placed = config ? config.slots.filter((sl) => sl.item).length : 0;
                    return (
                      <div
                        key={e.item.id}
                        className="flex flex-wrap items-center justify-between gap-2 border border-white/8 bg-black/15 px-3 py-2"
                      >
                        <div className="flex min-w-0 items-baseline gap-2">
                          <span className="min-w-0 truncate text-sm text-parch">{e.item.name}</span>
                          <span className="shrink-0 font-caps text-[0.55rem] uppercase tracking-[0.16em] text-muted">
                            {t(e.rank === "best" ? "rankBest" : "rankAlternative")}
                          </span>
                        </div>
                        <div className="grid w-full min-w-0 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end">
                          {hasCalamityPotentialTree(e.item.id) ? (
                            <DnaButton
                              variant={potentialPaths[e.item.id] ? "ghost" : "gold"}
                              onClick={() => setPotentialModalWeapon(e.item.id)}
                            >
                              {potentialPaths[e.item.id] ? t("potentialPathEdit") : t("potentialPathConfigure")}
                            </DnaButton>
                          ) : null}
                          {config ? (
                            <button
                              type="button"
                              onClick={() =>
                                setWeaponWedges((prev) => {
                                  const next = { ...prev };
                                  delete next[e.item.id];
                                  return next;
                                })
                              }
                              className="font-caps text-[0.55rem] uppercase tracking-[0.16em] text-muted underline-offset-2 hover:text-crimson-bright hover:underline"
                            >
                              {t("weaponWedgesClear")}
                            </button>
                          ) : null}
                          <DnaButton
                            variant={config ? "ghost" : "gold"}
                            onClick={() => {
                              setWeaponWedges((prev) =>
                                prev[e.item.id] ? prev : { ...prev, [e.item.id]: { slots: emptyWedgeSlots(8), affinity: null } },
                              );
                              setWedgeModalWeapon(e.item.id);
                            }}
                          >
                            {config ? t("weaponWedgesCount", { count: placed }) : t("weaponWedgesConfigure")}
                          </DnaButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </DnaPanel>

        <div ref={demonPanelRef} className="scroll-mt-24">
        <DnaPanel className="p-5 md:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <DnaSectionLabel>{t("demonWedges")}</DnaSectionLabel>
            <span className="font-caps text-[0.58rem] uppercase tracking-[0.16em] text-muted">
              {t("trackShiftCount", {
                count: demonSlots.filter((slot) => slot.track != null).length + (centerItem && centerTrack != null ? 1 : 0),
              })}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <DnaButton
              variant="gold"
              size="sm"
              icon={<ClipboardPaste className="h-3.5 w-3.5" aria-hidden />}
              onClick={() => openGameImport({ kind: "character" })}
            >
              {tGame("import")}
            </DnaButton>
            <GameCodeCopyButton code={characterCode} source="builder" align="start" />
          </div>
          {gameImportNotice?.scope === "character" ? (
            <p role="status" className="mt-2 text-xs text-gold">{gameImportNotice.text}</p>
          ) : null}
          <div className="mt-5 overflow-x-auto pb-3 pt-1">
            <DnaDemonWedgeEditor
              slots={demonSlots}
              centerItem={centerItem}
              accentHex={accentHex}
              scale="xl"
              className="min-w-[34rem]"
              onChange={setDemonSlots}
              onSlotClick={(position) => setEditing({ kind: "demon", position })}
              onToggleTrack={(position) => setDemonSlots((slots) => toggleSlotTrack(slots, position))}
              trackLabel={t("trackShiftToggle")}
              onCenterClick={() => setEditing({ kind: "center" })}
              centerTrack={centerItem ? centerTrack : null}
              onToggleCenterTrack={() =>
                setCenterTrack((track) => (track == null ? normalizeTrack(centerItem?.polarity) : null))
              }
            />
          </div>
        </DnaPanel>
        </div>

        {consonanceWeapon ? (
          <div ref={consonancePanelRef} className="scroll-mt-24">
          <DnaPanel className="p-4">
            <DnaSectionLabel>{t("consonance")}</DnaSectionLabel>
            <div className="mt-3 flex flex-wrap items-start gap-2">
              <DnaButton
                variant="gold"
                size="sm"
                icon={<ClipboardPaste className="h-3.5 w-3.5" aria-hidden />}
                onClick={() => openGameImport({ kind: "consonance", weaponName: consonanceWeapon.name })}
              >
                {tGame("import")}
              </DnaButton>
              <GameCodeCopyButton code={consonanceCode} source="builder" align="start" />
            </div>
            {gameImportNotice?.scope === "consonance" ? (
              <p role="status" className="mt-2 text-xs text-gold">{gameImportNotice.text}</p>
            ) : null}
            <div className="mt-4 overflow-x-auto overflow-y-hidden pb-2">
              <DnaConsonanceEditor
                slots={consonanceSlots}
                weapon={consonanceWeapon}
                accentHex={accentHex}
                scale="lg"
                onChange={setConsonanceSlots}
                onSlotClick={(position) => setEditing({ kind: "consonance", position })}
              />
            </div>
          </DnaPanel>
          </div>
        ) : null}

        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("genimons")}</DnaSectionLabel>
          <div className="mt-3">
            <DnaSlotRow
              entries={genimons}
              pool={options.genimons}
              max={3}
              label={t("pickGenimon")}
              allowRanks={false}
              onChange={setGenimons}
              renderFooter={(entry) => {
                // Emplacements en sphères autour de la créature, comme dans le jeu.
                const slots = genimonTraitSlots(entry.item.id);
                const keys = sanitizeTraitKeys(entry.item.id, genimonTraits[entry.item.id]);
                return (
                  <button
                    type="button"
                    onClick={() => setTraitModalGenimon(entry.item.id)}
                    title={t("genimonEditTraits", { count: keys.length, max: slots })}
                    aria-label={t("genimonEditTraits", { count: keys.length, max: slots })}
                    className="mt-0.5 flex items-center justify-center gap-1 rounded-full border border-white/10 bg-ink/60 px-2 py-1 transition-colors hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                  >
                    {Array.from({ length: slots }, (_, i) => {
                      const trait = keys[i] ? traitByKey.get(keys[i]) : null;
                      return trait?.icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={i} src={trait.icon} alt="" width={16} height={16} className="h-4 w-4 rounded-full" />
                      ) : (
                        <span
                          key={i}
                          aria-hidden
                          className="h-4 w-4 rounded-full border border-dashed border-white/25"
                        />
                      );
                    })}
                  </button>
                );
              }}
            />
          </div>
        </DnaPanel>

        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("team")}</DnaSectionLabel>
          <div className="mt-3 flex flex-wrap gap-2">
            {team.map((member, index) => (
              <div
                key={member.character.id}
                className="relative flex w-32 flex-col items-center gap-1.5 border border-white/8 bg-gradient-to-b from-[rgba(34,29,21,0.55)] to-[rgba(14,12,9,0.8)] p-2.5 text-center"
              >
                <button
                  type="button"
                  onClick={() => setTeam((current) => current.filter((_, i) => i !== index))}
                  aria-label={t("close")}
                  className="absolute right-1 top-1 z-[3] flex h-4 w-4 items-center justify-center rounded-full border border-white/20 bg-ink/80 text-[0.7rem] leading-none text-muted hover:border-crimson-bright hover:text-crimson-soft"
                >
                  ×
                </button>
                <span className="grid aspect-square w-full place-items-center overflow-hidden bg-black/25">
                  {member.character.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={member.character.icon} alt={member.character.name} className="h-full w-full object-cover object-[50%_15%]" />
                  ) : (
                    <span className="font-display text-2xl text-muted-2">◇</span>
                  )}
                </span>
                <span className="line-clamp-2 min-h-[2.1em] font-sans text-[0.72rem] leading-tight text-parch">
                  {member.character.name}
                </span>
                <DnaSelect
                  value={member.role}
                  onChange={(event) => {
                    const role = event.target.value as TeamRole;
                    setTeam((current) => current.map((m, i) => (i === index ? { ...m, role } : m)));
                  }}
                  aria-label={t("roleLabel")}
                  density="sm"
                  wrapClassName="w-full"
                  className="border border-white/15 bg-ink/70 py-1 pl-1.5 font-sans text-[0.7rem] text-parch outline-none focus:border-gold"
                >
                  {TEAM_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel(role)}
                    </option>
                  ))}
                </DnaSelect>
              </div>
            ))}
            {team.length < 3 ? (
              <button
                type="button"
                onClick={() => setEditing({ kind: "team" })}
                className="flex w-32 flex-col items-center justify-center gap-1 border border-dashed border-white/20 bg-white/2 p-2 text-muted-2 transition-colors hover:border-gold hover:text-gold"
              >
                <span className="text-2xl leading-none">＋</span>
                <span className="font-caps text-[0.55rem] uppercase tracking-[0.16em]">{t("addTeammate")}</span>
              </button>
            ) : null}
          </div>
        </DnaPanel>

        {isAuthenticated ? (
          <DnaPanel className="border-gold/45 bg-gold/5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-lg leading-tight text-parch">{t("publishCtaTitle")}</p>
                <p className="mt-1 max-w-prose text-xs leading-relaxed text-muted">{t("publishCtaHint")}</p>
              </div>
              <DnaButton variant="gold" disabled={publishing || title.trim().length < 3} onClick={publishBuild}>
      {publishing ? (editingBuildId ? t("updating") : t("publishing")) : editingBuildId ? t("update") : t("publish")}
              </DnaButton>
            </div>
          </DnaPanel>
        ) : null}
      </div>

      <aside className="grid min-w-0 gap-4 md:grid-cols-2 2xl:flex 2xl:flex-col">
        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("priorities")}</DnaSectionLabel>
          <div className="mt-3 flex flex-col gap-4">
            <div>
              <p className="mb-2 font-caps text-[0.62rem] uppercase tracking-[0.16em] text-muted">{t("stats")}</p>
              <DnaPriorityList items={statsPriority} pool={STATS_POOL} max={6} onChange={setStatsPriority} />
            </div>
            <div>
              <p className="mb-2 font-caps text-[0.62rem] uppercase tracking-[0.16em] text-muted">{t("skills")}</p>
              <DnaPriorityList items={skillPriority} pool={SKILL_POOL} max={3} onChange={setSkillPriority} />
            </div>
          </div>
        </DnaPanel>

        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("importExport")}</DnaSectionLabel>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <DnaButton
              variant="ghost"
              className="px-3"
              icon={<Download className="h-4 w-4" />}
              onClick={() => downloadBuild("json")}
            >
              JSON
            </DnaButton>
            <DnaButton
              variant="ghost"
              className="px-3"
              icon={<Download className="h-4 w-4" />}
              onClick={() => downloadBuild("xml")}
            >
              XML
            </DnaButton>
            <DnaButton
              variant="ghost"
              className="px-3"
              icon={<Upload className="h-4 w-4" />}
              onClick={() => openImport("json")}
            >
              JSON
            </DnaButton>
            <DnaButton
              variant="ghost"
              className="px-3"
              icon={<Upload className="h-4 w-4" />}
              onClick={() => openImport("xml")}
            >
              XML
            </DnaButton>
          </div>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,.xml,application/json,text/xml,application/xml"
            className="hidden"
            onChange={importBuild}
          />
          <DnaButton
            variant="gold"
            className="mt-2 w-full"
            icon={<ClipboardPaste className="h-4 w-4" aria-hidden />}
            onClick={() => openGameImport({ kind: "any" })}
          >
            {tGame("import")}
          </DnaButton>
        </DnaPanel>

        <DnaPanel className="p-4">
          <DnaSectionLabel>{t("share")}</DnaSectionLabel>
          <div className="mt-3 flex flex-col gap-2">
            <DnaButton variant="ghost" className="px-3" icon={<Link2 className="h-4 w-4" />} onClick={copyShareLink}>
              {t("shareCopyLink")}
            </DnaButton>
            <div className="grid grid-cols-3 gap-2">
              <DnaButton
                variant="ghost"
                className={`${X_BUTTON_CLASS} px-2 text-xs`}
                icon={<XIcon className="h-3.5 w-3.5" />}
                onClick={shareToX}
              >
                X
              </DnaButton>
              <DnaButton variant="ghost" className="px-2 text-xs" onClick={shareToFacebook}>Facebook</DnaButton>
              <DnaButton variant="ghost" className="px-2 text-xs" onClick={shareToReddit}>Reddit</DnaButton>
            </div>
            {canShareNative ? (
              <DnaButton variant="ghost" className="px-3" icon={<Share2 className="h-4 w-4" />} onClick={shareNative}>
                {t("shareNative")}
              </DnaButton>
            ) : null}
          </div>
        </DnaPanel>

        <DnaPanel className="border-gold/45 bg-gold/5 p-4">
          <DnaSectionLabel>{t("publication")}</DnaSectionLabel>
          <div className="mt-3 flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                {editingBuildId ? (
                  <p className="border border-gold/25 bg-gold/10 px-3 py-2 font-sans text-xs leading-relaxed text-gold">
                    {t("editModeHint")}
                  </p>
                ) : null}
                <DnaButton variant="gold" disabled={publishing || title.trim().length < 3} onClick={publishBuild}>
                  {publishing ? (editingBuildId ? t("updating") : t("publishing")) : editingBuildId ? t("update") : t("publish")}
                </DnaButton>
                <DnaButton variant="ghost" onClick={loadServerDraft}>
                  {t("loadServerDraft")}
                </DnaButton>
              </>
            ) : (
              <p className="font-sans text-sm text-muted">
                {t("loginToPublish")}
              </p>
            )}
            {message ? <p className="mt-2 font-sans text-sm text-gold">{message}</p> : null}
          </div>
        </DnaPanel>
      </aside>

      {editing && canPortal ? createPortal(
        <div
          className="fixed inset-0 z-[500] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setEditing(null)}
        >
          <div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={editing.kind === "team" ? t("pickTeammate") : editing.kind === "center" ? t("pickCenterMod") : editing.kind === "weaponAffinity" ? t("pickAffinity") : editing.kind === "weaponWedge" ? t("pickWeaponWedge") : t("pickMod")}
            className="max-h-[88vh] w-full max-w-5xl overflow-y-auto overscroll-contain border border-line/25 bg-panel/95 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.7)] md:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-caps text-xs uppercase tracking-[0.18em] text-gold">
                {editing.kind === "team" ? t("pickTeammate") : editing.kind === "center" ? t("pickCenterMod") : editing.kind === "weaponAffinity" ? t("pickAffinity") : editing.kind === "weaponWedge" ? t("pickWeaponWedge") : t("pickMod")}
              </h3>
              <DnaButton onClick={() => setEditing(null)} className="px-3 py-1.5 text-xs">
                {t("close")}
              </DnaButton>
            </div>
            <DnaItemPicker
              items={
                editing.kind === "team"
                  ? teamPool
                  : editing.kind === "center"
                    ? centerMods
                    : editing.kind === "weaponAffinity"
                      ? ELEMENT_PICKER_ITEMS
                      : wedgePoolFor(editing)
              }
              usedIds={editing.kind === "team" ? team.map((member) => member.character.id) : undefined}
              columns={6}
              minColumnWidth="8.25rem"
              onSelect={editing.kind === "team" ? pickTeammate : editing.kind === "weaponAffinity" ? pickAffinity : pickMod}
            />
          </div>
        </div>,
        document.body,
      ) : null}
      {(() => {
        const id = wedgeModalWeapon;
        if (!id) return null;
        const entry = [...meleeWeapons, ...rangedWeapons].find((e) => e.item.id === id);
        const config = weaponWedges[id];
        if (!entry || !config) return null;
        const weaponClass = (entry.item.weaponClass ?? "melee") as "melee" | "ranged";
        return (
          <DnaDialog open onClose={() => setWedgeModalWeapon(null)} title={entry.item.name} size="3xl">
            <div className="p-5">
              <p className="mb-4 max-w-prose text-xs leading-relaxed text-muted">{t("weaponWedgesModalHelp")}</p>
              <div className="mb-4 flex flex-wrap items-start gap-2">
                <DnaButton
                  variant="gold"
                  size="sm"
                  icon={<ClipboardPaste className="h-3.5 w-3.5" aria-hidden />}
                  onClick={() => openGameImport({ kind: "weapon", weaponId: id, weaponName: entry.item.name })}
                >
                  {tGame("import")}
                </DnaButton>
                <GameCodeCopyButton
                  align="start"
                  source="builder-weapon"
                  code={weaponGameCode(
                    id,
                    config.slots.map((slot) => ({ position: slot.position, itemId: slot.item?.id })),
                  )}
                />
              </div>
              {gameImportNotice?.scope === id ? (
                <p role="status" className="-mt-2 mb-4 text-xs text-gold">{gameImportNotice.text}</p>
              ) : null}
              <div className="overflow-x-auto pb-2">
                <DnaDemonWedgeEditor
                  slots={config.slots}
                  centerItem={affinityCenterItem(config.affinity)}
                  accentHex={config.affinity ? ELEMENTS[config.affinity].hex : accentHex}
                  scale="lg"
                  className="min-w-[30rem]"
                  onChange={(slots) => setWeaponWedges((prev) => ({ ...prev, [id]: { ...prev[id], slots } }))}
                  onSlotClick={(position) => setEditing({ kind: "weaponWedge", weaponId: id, weaponClass, position })}
                  onToggleTrack={(position) =>
                    setWeaponWedges((prev) => ({ ...prev, [id]: { ...prev[id], slots: toggleSlotTrack(prev[id].slots, position) } }))
                  }
                  trackLabel={t("trackShiftToggle")}
                  onCenterClick={() => setEditing({ kind: "weaponAffinity", weaponId: id })}
                />
              </div>
            </div>
          </DnaDialog>
        );
      })()}
      {(() => {
        const id = potentialModalWeapon;
        if (!id) return null;
        const entry = [...meleeWeapons, ...rangedWeapons].find((e) => e.item.id === id);
        if (!entry || !hasCalamityPotentialTree(id)) return null;
        const order = potentialPaths[id] ?? null;
        return (
          <DnaDialog
            open
            onClose={() => setPotentialModalWeapon(null)}
            title={t("potentialPathModalTitle", { weapon: entry.item.name })}
            size="3xl"
          >
            <div className="p-5">
              <p className="mb-2 max-w-prose text-xs leading-relaxed text-muted">{t("potentialPathModalHelp")}</p>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-xs text-parch/80">
                  {order ? null : t("potentialPathEmpty")}
                </p>
                {order ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPotentialPaths((prev) => {
                        const next = { ...prev };
                        delete next[id];
                        return next;
                      })
                    }
                    className="font-caps text-[0.55rem] uppercase tracking-[0.16em] text-muted underline-offset-2 hover:text-crimson-bright hover:underline"
                  >
                    {t("potentialPathClear")}
                  </button>
                ) : null}
              </div>
              <CalamityPotentialTree
                weaponItemId={id}
                lang={gameLang}
                fusionLevel={5}
                recommendedOrder={order}
                onNodeClick={(nodeId) =>
                  setPotentialPaths((prev) => {
                    const next = pickPotentialNode(id, prev[id] ?? null, nodeId);
                    return next ? { ...prev, [id]: next } : prev;
                  })
                }
              />
            </div>
          </DnaDialog>
        );
      })()}
      <GameCodeImportDialog
        target={gameImportTarget}
        onClose={() => setGameImportTarget(null)}
        context={gameImportContext}
        isWeaponListFull={isWeaponListFull}
        onImport={applyGameCodeImport}
        onSwitchCharacter={switchToCodeCharacter}
      />
      {(() => {
        const id = traitModalGenimon;
        if (!id) return null;
        const entry = genimons.find((e) => e.item.id === id);
        if (!entry) return null;
        const slots = genimonTraitSlots(id);
        const selected = sanitizeTraitKeys(id, genimonTraits[id]);
        return (
          <DnaDialog open onClose={() => setTraitModalGenimon(null)} title={entry.item.name} size="2xl">
            <div className="p-5">
              <p className="mb-5 max-w-prose text-xs leading-relaxed text-muted">{t("genimonTraitsModalHelp")}</p>
              <DnaGenimonTraitEditor
                groups={traitGroups}
                selected={selected}
                max={slots}
                portrait={{ name: entry.item.name, icon: entry.item.icon ?? null }}
                countLabel={t("genimonTraitCount", { count: selected.length, max: slots })}
                fullHint={t("genimonTraitFull")}
                emptySlotLabel={t("genimonEmptySlot")}
                onChange={(keys) => setGenimonTraits((prev) => ({ ...prev, [id]: keys }))}
              />
            </div>
          </DnaDialog>
        );
      })()}
      {publishing ? (
        // Voile plein écran pendant la publication, sinon aucun signal visible.
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[600] flex flex-col items-center justify-center gap-4 bg-black/80 backdrop-blur-sm p-6 text-center"
        >
          <span
            aria-hidden
            className="h-10 w-10 animate-spin rounded-full border-2 border-gold/25 border-t-gold motion-reduce:animate-none"
          />
          <p className="font-display text-xl text-parch">{t("publishOverlayTitle")}</p>
          <p className="max-w-sm text-xs leading-relaxed text-muted">{t("publishOverlayHint")}</p>
        </div>
      ) : null}
    </div>
  );
}
