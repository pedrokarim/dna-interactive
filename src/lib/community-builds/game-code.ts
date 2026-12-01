// Code communautaire du jeu : ce que donnent « Copier le code communautaire » et
// « Importer un ensemble » dans l'écran des Demon Wedges.
//
// Format (ModModel_CopyModeComp.lua, CreateModSuitCopyCode) :
//   1 lettre : C personnage, W arme, U arme de consonance
//   4 caractères base 36 : l'ID du personnage ou de l'arme
//   puis 4 caractères base 36 par case, dans l'ordre des cases du jeu, 0000 = vide
//
// Le code ne porte ni les niveaux, ni les pistes des cases : seulement des ID.
// En jeu, l'import n'est accepté que sur le même personnage ou la même arme.
// Une arme de consonance a 4 cases et le jeu écrit 0000 à la place de son ID
// (code copié en jeu par Karim le 30/11/2026 : U000016FU16FW16FT16IM) : le code
// ne dit donc pas à quel personnage il appartient.

export type GameCodeKind = "character" | "weapon" | "consonance";

export interface GameCodeSlot {
  /** Position sur le site (1-8), déjà traduite depuis la case du jeu. */
  position: number;
  modId: number;
}

export interface GameCode {
  kind: GameCodeKind;
  /** charId du personnage (celui de l'élément joué), ID numérique de l'arme, 0 pour une consonance. */
  targetId: number;
  slots: GameCodeSlot[];
  /** Pièce centrale, personnage seulement (case 9 du jeu). */
  centerModId: number | null;
}

/** Pourquoi un texte collé n'est pas un code du jeu, avec de quoi l'expliquer au joueur. */
export type GameCodeError =
  | { reason: "empty" }
  /** Première lettre autre que C, W ou U. */
  | { reason: "prefix"; letter: string }
  /** Caractères hors 0-9 et A-Z (accents, tirets, ponctuation). */
  | { reason: "characters"; characters: string }
  /** Code coupé ou collé deux fois : la longueur ne tombe pas sur des groupes de 4. */
  | { reason: "length"; length: number; kind: GameCodeKind }
  /** Code de teinture d'une apparence (écran Teinture du jeu), pas de Demon Wedges. */
  | { reason: "dye" };

export type GameCodeDecodeResult = { ok: true; code: GameCode } | { ok: false; error: GameCodeError };

const ID_LENGTH = 4;
const MAX_ID = 36 ** ID_LENGTH - 1;

// Le jeu numérote ses cases dans un autre ordre que le site. Rangée du haut du
// jeu, de gauche à droite : 1, 3, (centre), 4, 2 ; rangée du bas : 5, 7, 8, 6.
// Le site numérote de gauche à droite. Vérifié sur trois codes copiés en jeu
// (Rhythm, Requiem d'épines, Énigme insoluble) contre nos builds. Une consonance
// n'a que la rangée du haut : ses cases 1 à 4 suivent le même ordre (vérifié sur
// la capture de son écran, pièces lues de gauche à droite).
// Index = case du jeu - 1, valeur = position sur le site.
const POSITION_BY_GAME_SLOT = [1, 4, 2, 3, 5, 8, 6, 7] as const;
const OUTER_SLOTS = POSITION_BY_GAME_SLOT.length;
const CONSONANCE_SLOTS = 4;

const KIND_LETTERS: Record<GameCodeKind, string> = { character: "C", weapon: "W", consonance: "U" };
const KIND_BY_LETTER: Record<string, GameCodeKind> = { C: "character", W: "weapon", U: "consonance" };

/** Cases autour du centre : 8 pour un personnage ou une arme, 4 pour une consonance. */
const SLOT_COUNT: Record<GameCodeKind, number> = { character: OUTER_SLOTS, weapon: OUTER_SLOTS, consonance: CONSONANCE_SLOTS };

/** Longueur d'un code complet : la lettre, la cible, les cases, puis le centre d'un personnage. */
export const GAME_CODE_LENGTH: Record<GameCodeKind, number> = {
  character: 1 + ID_LENGTH * (2 + OUTER_SLOTS),
  weapon: 1 + ID_LENGTH * (1 + OUTER_SLOTS),
  consonance: 1 + ID_LENGTH * (1 + CONSONANCE_SLOTS),
};

function toBase36(value: number): string {
  return value.toString(36).toUpperCase().padStart(ID_LENGTH, "0");
}

function isValidId(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_ID;
}

/**
 * Fabrique le code tel que le jeu l'attend. `null` si un ID ne tient pas dans
 * le format (ne devrait jamais arriver avec des données du jeu).
 */
export function encodeGameCode(code: GameCode): string | null {
  if (!isValidId(code.targetId) || (code.targetId === 0 && code.kind !== "consonance")) return null;
  const parts = [KIND_LETTERS[code.kind], toBase36(code.targetId)];
  for (const position of POSITION_BY_GAME_SLOT.slice(0, SLOT_COUNT[code.kind])) {
    const modId = code.slots.find((slot) => slot.position === position)?.modId ?? 0;
    if (!isValidId(modId)) return null;
    parts.push(toBase36(modId));
  }
  if (code.kind === "character") {
    const center = code.centerModId ?? 0;
    if (!isValidId(center)) return null;
    parts.push(toBase36(center));
  }
  return parts.join("");
}

// Le jeu partage aussi les teintures d'une apparence (ModModel_DyePlanCopyModeComp.lua,
// GenerateShareCommunityCopyCode) : C tenue, W skin d'arme, H coiffure, puis l'ID de
// l'apparence sur 10 caractères base 36, puis 2 caractères par zone de couleur.
// Il partage les lettres C et W avec les Demon Wedges, mais un ID d'apparence tient
// sur 6 caractères : ses 4 premiers valent toujours 0000, ce qu'aucun personnage ni
// aucune arme n'a (code copié en jeu par Karim le 01/12/2026 : C000000BD12000000000000000000).
function isDyeCode(value: string): boolean {
  const letter = value[0];
  if (letter !== "C" && letter !== "W" && letter !== "H") return false;
  if (value.length < 11 || (value.length - 11) % 2 !== 0) return false;
  return letter === "H" || value.slice(1, 5) === "0000";
}

/**
 * Lit un code collé par un joueur. Tolère les espaces et les minuscules ; ne
 * vérifie pas que les ID existent, c'est le rôle de l'appelant.
 */
export function decodeGameCode(raw: string): GameCodeDecodeResult {
  const value = raw.replace(/\s+/g, "").toUpperCase();
  if (!value) return { ok: false, error: { reason: "empty" } };
  const letter = value[0];
  if (isDyeCode(value)) return { ok: false, error: { reason: "dye" } };
  const kind: GameCodeKind | undefined = KIND_BY_LETTER[letter];
  if (!kind) return { ok: false, error: { reason: "prefix", letter } };
  const strange = value.match(/[^0-9A-Z]/g);
  if (strange) return { ok: false, error: { reason: "characters", characters: [...new Set(strange)].join(" ") } };

  // Le jeu accepte un code plus court que le complet (cases de fin vides).
  const body = value.slice(1);
  if (body.length < ID_LENGTH || body.length % ID_LENGTH !== 0 || value.length > GAME_CODE_LENGTH[kind]) {
    return { ok: false, error: { reason: "length", length: value.length, kind } };
  }

  const groups: number[] = [];
  for (let index = 0; index < body.length; index += ID_LENGTH) {
    groups.push(parseInt(body.slice(index, index + ID_LENGTH), 36));
  }
  const [targetId, ...modIds] = groups;

  const slots: GameCodeSlot[] = [];
  modIds.slice(0, SLOT_COUNT[kind]).forEach((modId, gameIndex) => {
    if (modId > 0) slots.push({ position: POSITION_BY_GAME_SLOT[gameIndex], modId });
  });
  slots.sort((a, b) => a.position - b.position);
  const center = kind === "character" ? modIds[OUTER_SLOTS] ?? 0 : 0;

  return { ok: true, code: { kind, targetId, slots, centerModId: center > 0 ? center : null } };
}

/** `mods-51942` → 51942, `weapons-20599` → 20599. */
export function numericItemId(itemId: string | null | undefined): number | null {
  const match = itemId ? /-(\d+)$/.exec(itemId) : null;
  return match ? Number(match[1]) : null;
}

/** Les cases d'un build du site (ID `mods-…`) au format du code. */
export function gameCodeSlots(
  slots: ReadonlyArray<{ position: number; itemId: string | null | undefined }>,
): GameCodeSlot[] {
  const result: GameCodeSlot[] = [];
  for (const slot of slots) {
    const modId = numericItemId(slot.itemId);
    if (modId !== null && slot.position >= 1 && slot.position <= OUTER_SLOTS) {
      result.push({ position: slot.position, modId });
    }
  }
  return result;
}

/**
 * Le charId que le jeu met dans le code : celui de l'élément joué. Les
 * protagonistes en changent selon l'élément (Vita Umbro 1201, Lumino 1601).
 */
export function gameCharIdFor(
  character: { charId: number; variants?: Record<string, { charId: number }> },
  elementKey: string | null | undefined,
): number {
  return (elementKey ? character.variants?.[elementKey]?.charId : undefined) ?? character.charId;
}

/** Code d'un build de personnage, ou `null` s'il n'a aucune pièce. */
export function characterGameCode(
  charId: number,
  slots: ReadonlyArray<{ position: number; itemId: string | null | undefined }>,
  centerItemId: string | null | undefined,
): string | null {
  const codeSlots = gameCodeSlots(slots);
  const centerModId = numericItemId(centerItemId);
  if (codeSlots.length === 0 && centerModId === null) return null;
  return encodeGameCode({ kind: "character", targetId: charId, slots: codeSlots, centerModId });
}

/** Code d'un build d'arme, ou `null` s'il n'a aucune pièce. */
export function weaponGameCode(
  weaponItemId: string,
  slots: ReadonlyArray<{ position: number; itemId: string | null | undefined }>,
): string | null {
  const weaponId = numericItemId(weaponItemId);
  const codeSlots = gameCodeSlots(slots);
  if (weaponId === null || codeSlots.length === 0) return null;
  return encodeGameCode({ kind: "weapon", targetId: weaponId, slots: codeSlots, centerModId: null });
}

/**
 * Code d'une arme de consonance, ou `null` sans pièce. Ses cases sont rangées
 * de gauche à droite (index 0 = position 1), comme sur la fiche et dans le builder.
 */
export function consonanceGameCode(slots: ReadonlyArray<string | null | undefined>): string | null {
  const codeSlots = gameCodeSlots(
    slots.slice(0, CONSONANCE_SLOTS).map((itemId, index) => ({ position: index + 1, itemId })),
  );
  if (codeSlots.length === 0) return null;
  return encodeGameCode({ kind: "consonance", targetId: 0, slots: codeSlots, centerModId: null });
}
