import paletteJson from "@/data/cosmetics/dye-palette.json";

// Code de teinture du jeu : ce que donne « Copier le code communautaire » dans l'écran
// Teinture, et ce que lit « Importer une configuration ».
//
// Format (ModModel_DyePlanCopyModeComp.lua, GenerateShareCommunityCopyCode) :
//   1 lettre : C tenue, H coiffure, W skin d'arme
//   10 caractères base 36 : l'ID de l'apparence
//   puis 2 caractères base 36 par zone, 00 = couleur d'origine
//
// Le jeu lit un code tant que sa longueur fait 11 + 2n, quel que soit n, et refuse
// une apparence qu'il ne connaît pas. Code copié en jeu par Karim le 01/12/2026 :
// C000000BD12000000000000000000 (Valse mécanique de Psyche, aucune zone teinte).

export type DyeKind = "outfit" | "hairstyle" | "weaponSkin";

/** Une zone sans teinte vaut `null` (le jeu écrit 00 et lit -1). */
export type DyePlan = { kind: DyeKind; skinId: number; colors: (number | null)[] };

export type DyeCodeError =
  | { reason: "empty" }
  | { reason: "prefix"; letter: string }
  | { reason: "characters"; characters: string }
  | { reason: "length"; length: number };

export type DyeCodeDecodeResult = { ok: true; plan: DyePlan } | { ok: false; error: DyeCodeError };

export type DyeColor = { id: number; rgb: number[]; dyeId: number; hairDyeId: number };

type DyePalette = {
  partCount: Record<DyeKind, number>;
  colorsPerRow: number;
  colors: DyeColor[];
  outfitPartColors: Record<string, number[]>;
};

const palette = paletteJson as DyePalette;

const SKIN_ID_LENGTH = 10;
const COLOR_LENGTH = 2;
const HEADER_LENGTH = 1 + SKIN_ID_LENGTH;
const MAX_COLOR_ID = 36 ** COLOR_LENGTH - 1;

const LETTER_BY_KIND: Record<DyeKind, string> = { outfit: "C", hairstyle: "H", weaponSkin: "W" };
const KIND_BY_LETTER: Record<string, DyeKind> = { C: "outfit", H: "hairstyle", W: "weaponSkin" };

/** Catégorie des fiches cosmétiques du site pour chaque type d'apparence teintable. */
export const DYE_CATEGORY_BY_KIND: Record<DyeKind, string> = {
  outfit: "outfits",
  hairstyle: "hairstyles",
  weaponSkin: "weapon-skins",
};

const KIND_BY_CATEGORY: Record<string, DyeKind> = Object.fromEntries(
  Object.entries(DYE_CATEGORY_BY_KIND).map(([kind, category]) => [category, kind as DyeKind]),
);

/** Type d'apparence teintable d'une catégorie de fiches, ou `null` si elle ne se teint pas. */
export function dyeKindForCategory(category: string): DyeKind | null {
  return KIND_BY_CATEGORY[category] ?? null;
}

/** Nombre de zones de l'écran Teinture : 9 pour une tenue, 6 pour une coiffure, 4 pour une arme. */
export function dyePartCount(kind: DyeKind): number {
  return palette.partCount[kind];
}

export const DYE_COLORS_PER_ROW = palette.colorsPerRow;

/** Taille du nuancier complet (63 couleurs en 1.8). */
export const DYE_COLOR_COUNT = palette.colors.length;

const colorsById = new Map(palette.colors.map((color) => [color.id, color]));

export function getDyeColor(id: number | null | undefined): DyeColor | null {
  return id == null ? null : (colorsById.get(id) ?? null);
}

/**
 * Couleurs proposées pour une zone, dans l'ordre du nuancier du jeu. La zone 8 d'une
 * tenue n'en accepte que quelques-unes (`DyePart`) ; les autres zones, toutes.
 */
export function dyeColorsForPart(kind: DyeKind, partIndex: number): DyeColor[] {
  const allowed = kind === "outfit" ? palette.outfitPartColors[String(partIndex + 1)] : undefined;
  if (!allowed) return palette.colors;
  const set = new Set(allowed);
  return palette.colors.filter((color) => set.has(color.id));
}

/** Teinture consommée par une couleur : une coiffure en utilise une autre que le reste. */
export function dyeItemFor(kind: DyeKind, color: DyeColor): number {
  return kind === "hairstyle" ? color.hairDyeId : color.dyeId;
}

/** Nombre de zones peintes avec chaque teinture, dans l'ordre des zones. */
export function dyeUsage(plan: DyePlan): { dyeId: number; zones: number }[] {
  const usage = new Map<number, number>();
  for (const id of plan.colors) {
    const color = getDyeColor(id);
    if (!color) continue;
    const dyeId = dyeItemFor(plan.kind, color);
    usage.set(dyeId, (usage.get(dyeId) ?? 0) + 1);
  }
  return [...usage.entries()].map(([dyeId, zones]) => ({ dyeId, zones }));
}

function toBase36(value: number, length: number): string {
  return value.toString(36).toUpperCase().padStart(length, "0");
}

/**
 * Code tel que le jeu l'attend, une paire de caractères par zone. `null` si un ID ne
 * tient pas dans le format (les teintes spéciales d'arme, 10001 et 10002, n'y tiennent pas).
 */
export function encodeDyeCode(plan: DyePlan): string | null {
  if (!Number.isInteger(plan.skinId) || plan.skinId <= 0 || plan.skinId >= 36 ** SKIN_ID_LENGTH) return null;
  const parts = [LETTER_BY_KIND[plan.kind], toBase36(plan.skinId, SKIN_ID_LENGTH)];
  for (const id of plan.colors) {
    if (id == null) {
      parts.push("00");
      continue;
    }
    if (!Number.isInteger(id) || id <= 0 || id > MAX_COLOR_ID) return null;
    parts.push(toBase36(id, COLOR_LENGTH));
  }
  return parts.join("");
}

/** Lit un code collé par un joueur. Tolère les espaces et les minuscules, comme le jeu. */
export function decodeDyeCode(raw: string): DyeCodeDecodeResult {
  const value = raw.replace(/\s+/g, "").toUpperCase();
  if (!value) return { ok: false, error: { reason: "empty" } };
  const kind = KIND_BY_LETTER[value[0]];
  if (!kind) return { ok: false, error: { reason: "prefix", letter: value[0] } };
  const strange = value.match(/[^0-9A-Z]/g);
  if (strange) return { ok: false, error: { reason: "characters", characters: [...new Set(strange)].join(" ") } };
  if (value.length < HEADER_LENGTH || (value.length - HEADER_LENGTH) % COLOR_LENGTH !== 0) {
    return { ok: false, error: { reason: "length", length: value.length } };
  }
  const skinId = parseInt(value.slice(1, HEADER_LENGTH), 36);
  const colors: (number | null)[] = [];
  for (let index = HEADER_LENGTH; index < value.length; index += COLOR_LENGTH) {
    const id = parseInt(value.slice(index, index + COLOR_LENGTH), 36);
    colors.push(id === 0 ? null : id);
  }
  return { ok: true, plan: { kind, skinId, colors } };
}

/**
 * Un code de Demon Wedges peut commencer par C ou W lui aussi. Un ID d'apparence tient
 * sur 6 caractères, donc les 4 premiers d'un code de teinture valent 0000, ce qu'aucun
 * code de Demon Wedges n'a ; une coiffure (H) n'existe que côté teinture.
 */
export function looksLikeDyeCode(raw: string): boolean {
  const value = raw.replace(/\s+/g, "").toUpperCase();
  const letter = value[0];
  if (letter !== "C" && letter !== "W" && letter !== "H") return false;
  if (value.length < HEADER_LENGTH || (value.length - HEADER_LENGTH) % COLOR_LENGTH !== 0) return false;
  return letter === "H" || value.slice(1, 5) === "0000";
}

/** Ramène un plan au nombre de zones de son type : zones manquantes sans teinte, zones en trop ignorées. */
export function normalizeDyePlan(plan: DyePlan): DyePlan {
  const count = dyePartCount(plan.kind);
  const colors = Array.from({ length: count }, (_, index) => {
    const id = plan.colors[index] ?? null;
    return id != null && getDyeColor(id) ? id : null;
  });
  return { ...plan, colors };
}

/** `rgb(183 221 232)` pour une pastille. */
export function dyeColorCss(color: DyeColor): string {
  const [r = 0, g = 0, b = 0] = color.rgb;
  return `rgb(${r} ${g} ${b})`;
}
