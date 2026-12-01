import type { DnaPickerItem } from "@/components/dna/ItemPicker";
import type { ElementKey } from "@/components/dna/elements";
import { decodeGameCode, type GameCodeError, type GameCodeKind, type GameCodeSlot } from "./game-code";
import type { BuilderCharacterOption } from "./options";
import { canEquipAsCenter, canEquipOnCharacter } from "./wedge-rules";

// Ce que le builder fera d'un code collé : le décoder, retrouver le personnage
// ou l'arme, puis garder les pièces que le build accepte, avec les mêmes règles
// que le picker et le serveur.

export type GameCodeImportSlot = { position: number; item: DnaPickerItem };

export type GameCodeImportPlan =
  | { status: "empty" }
  /** Le texte n'est pas un code du jeu. */
  | { status: "error"; error: GameCodeError }
  /** Le format est bon, mais aucun personnage ou arme du site ne porte cet ID. */
  | { status: "unknownTarget"; kind: Exclude<GameCodeKind, "consonance">; targetId: number }
  /** Code d'arme de consonance, alors que le personnage ouvert n'en a pas. */
  | { status: "noConsonance" }
  /** Le code est celui d'un autre personnage (ou d'un autre élément du même). */
  | { status: "otherCharacter"; characterId: string; element: ElementKey | null; name: string }
  | {
      status: "character";
      slots: GameCodeImportSlot[];
      center: DnaPickerItem | null;
      /** Pièces absentes du catalogue du site. */
      unknown: number;
      /** Pièces connues mais refusées par les règles de la case. */
      skipped: number;
    }
  | {
      status: "weapon";
      weapon: DnaPickerItem;
      slots: GameCodeImportSlot[];
      unknown: number;
      skipped: number;
    }
  | {
      status: "consonance";
      /** L'arme de consonance du personnage ouvert : le code ne dit pas laquelle. */
      weapon: DnaPickerItem;
      slots: GameCodeImportSlot[];
      unknown: number;
      skipped: number;
    };

export type GameCodeImportContext = {
  characters: BuilderCharacterOption[];
  weapons: DnaPickerItem[];
  mods: DnaPickerItem[];
  weaponWedges: { melee: DnaPickerItem[]; ranged: DnaPickerItem[] };
  /** Personnage et élément ouverts dans le builder. */
  characterId: string;
  element: ElementKey | null;
};

function findCharacter(characters: BuilderCharacterOption[], charId: number) {
  for (const character of characters) {
    for (const [element, id] of Object.entries(character.gameCharIds)) {
      if (id === charId) return { character, element: element as ElementKey };
    }
  }
  return null;
}

/** Garde les pièces connues et acceptées, et compte les autres. */
function pickPieces(
  slots: GameCodeSlot[],
  mods: Map<string, DnaPickerItem>,
  accepts: (item: DnaPickerItem) => boolean,
  allowDuplicates = false,
) {
  const kept: GameCodeImportSlot[] = [];
  const seen = new Set<string>();
  let unknown = 0;
  let skipped = 0;
  for (const slot of slots) {
    const item = mods.get(`mods-${slot.modId}`);
    if (!item) {
      unknown += 1;
    } else if (!accepts(item) || (!allowDuplicates && seen.has(item.id) && !item.wedge?.stackable)) {
      skipped += 1;
    } else {
      seen.add(item.id);
      kept.push({ position: slot.position, item });
    }
  }
  return { kept, unknown, skipped };
}

export function planGameCodeImport(raw: string, context: GameCodeImportContext): GameCodeImportPlan {
  if (!raw.trim()) return { status: "empty" };
  const decoded = decodeGameCode(raw);
  if (!decoded.ok) return { status: "error", error: decoded.error };
  const { code } = decoded;
  const mods = new Map(context.mods.map((item) => [item.id, item]));

  if (code.kind === "consonance") {
    // Le jeu écrit 0000 à la place de l'arme : le code va sur celle du personnage ouvert.
    const current = context.characters.find((character) => character.id === context.characterId);
    const weapon = context.element ? current?.consonanceByElement[context.element] ?? null : null;
    if (!weapon) return { status: "noConsonance" };
    // Comme le picker et le serveur pour la consonance : toute pièce connue est acceptée.
    const { kept, unknown, skipped } = pickPieces(code.slots, mods, () => true, true);
    return { status: "consonance", weapon, slots: kept, unknown, skipped };
  }

  if (code.kind === "weapon") {
    const weapon = context.weapons.find((item) => item.id === `weapons-${code.targetId}`);
    if (!weapon) return { status: "unknownTarget", kind: "weapon", targetId: code.targetId };
    const pool = new Set(
      (weapon.weaponClass === "melee" ? context.weaponWedges.melee : context.weaponWedges.ranged).map((item) => item.id),
    );
    const { kept, unknown, skipped } = pickPieces(code.slots, mods, (item) => pool.has(item.id));
    return { status: "weapon", weapon, slots: kept, unknown, skipped };
  }

  const found = findCharacter(context.characters, code.targetId);
  if (!found) return { status: "unknownTarget", kind: "character", targetId: code.targetId };
  if (found.character.id !== context.characterId || found.element !== context.element) {
    const label = found.character.elements.length > 1
      ? `${found.character.name} (${found.character.elements.find((e) => e.key === found.element)?.label ?? found.element})`
      : found.character.name;
    return { status: "otherCharacter", characterId: found.character.id, element: found.element, name: label };
  }

  const element = found.element;
  const { kept, unknown, skipped } = pickPieces(
    code.slots,
    mods,
    (item) => Boolean(item.wedge && canEquipOnCharacter(item.wedge, element)),
  );
  let center: DnaPickerItem | null = null;
  let centerUnknown = 0;
  let centerSkipped = 0;
  if (code.centerModId !== null) {
    const item = mods.get(`mods-${code.centerModId}`);
    if (!item) centerUnknown = 1;
    else if (!item.wedge || !canEquipAsCenter(item.wedge, element)) centerSkipped = 1;
    else center = item;
  }
  return {
    status: "character",
    slots: kept,
    center,
    unknown: unknown + centerUnknown,
    skipped: skipped + centerSkipped,
  };
}
