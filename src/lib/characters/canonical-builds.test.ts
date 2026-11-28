import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import modsJson from "@/data/items/mods.items.json";
import charactersJson from "@/data/characters/characters.json";
import type { ElementKey } from "@/components/dna/elements";
import type { ItemRecord } from "@/lib/items/types";
import type { CharacterRecord } from "@/lib/characters/types";
import {
  canEquipAsCenter,
  checkCharacterWedges,
  checkWeaponWedgeDuplicates,
  describeWedge,
} from "@/lib/community-builds/wedge-rules";
import { WEDGE_SLOT_POSITIONS } from "./wedge-slots";

// Les builds canoniques (fiches perso et fiches arme) passent les mêmes règles
// que les builds communautaires. Ils sont lus sur le disque, fichier par
// fichier, pour que l'échec nomme le JSON fautif. Un build à moins de 8 pièces
// déclare quand même ses 8 cases, avec `itemId: null` sur les cases vides.

type RawSlot = { position: number; itemId: string | null; track?: number | null };
type RawWedges = { slots?: RawSlot[]; centerItemId?: string | null; centerTrack?: number | null };
type RawWeaponEntry = { itemId: string; demonWedges?: RawWedges };
type RawCharacterBuild = {
  characterId: string;
  demonWedges?: RawWedges;
  weapons?: { melee?: RawWeaponEntry[]; ranged?: RawWeaponEntry[] };
};
type RawWeaponBuild = { weaponId: string; demonWedges: RawWedges };

const mods = new Map((modsJson as unknown as ItemRecord[]).map((mod) => [mod.id, mod]));
const resolve = (itemId: string) => {
  const mod = mods.get(itemId);
  return mod ? describeWedge(mod) : null;
};
const characters = new Map((charactersJson as unknown as CharacterRecord[]).map((c) => [c.id, c]));
const root = path.join(process.cwd(), "src/data");

function readJsonFiles<T>(dir: string): { file: string; builds: T[] }[] {
  const folder = path.join(root, dir);
  return readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .map((file) => {
      const json = JSON.parse(readFileSync(path.join(folder, file), "utf8"));
      return { file, builds: Array.isArray(json) ? json : [json] };
    });
}

const characterBuilds = readJsonFiles<RawCharacterBuild>("characters/builds").flatMap(({ file, builds }) =>
  builds.map((build, index) => ({ label: builds.length > 1 ? `${file} #${index}` : file, build })),
);
const weaponBuilds = readJsonFiles<RawWeaponBuild>("weapons/builds").flatMap(({ file, builds }) =>
  builds.map((build) => ({ label: file, build })),
);

/** Toutes les tables de wedges : celle du perso, celles des armes qu'il porte, celles des fiches arme. */
const allTables = [
  ...characterBuilds.flatMap(({ label, build }) => [
    ...(build.demonWedges ? [{ label, wedges: build.demonWedges }] : []),
    ...[...(build.weapons?.melee ?? []), ...(build.weapons?.ranged ?? [])]
      .filter((weapon) => weapon.demonWedges)
      .map((weapon) => ({ label: `${label} > ${weapon.itemId}`, wedges: weapon.demonWedges! })),
  ]),
  ...weaponBuilds.map(({ label, build }) => ({ label, wedges: build.demonWedges })),
];

const placed = (wedges: RawWedges) =>
  (wedges.slots ?? []).filter((slot): slot is RawSlot & { itemId: string } => slot.itemId !== null);

function weaponTableErrors(name: string, wedges: RawWedges): string[] {
  const slots = placed(wedges);
  const errors = checkWeaponWedgeDuplicates(name, slots);
  for (const slot of slots) {
    const info = resolve(slot.itemId);
    if (info && info.pool !== "weapon") errors.push(`case ${slot.position} : ${slot.itemId} n'est pas une pièce d'arme`);
    if (slot.track != null && info?.polarity != null && slot.track !== info.polarity) {
      errors.push(`case ${slot.position} : piste ${slot.track}, polarité ${info.polarity}`);
    }
  }
  return errors;
}

describe("builds canoniques de Demon Wedges", () => {
  it("trouve des builds d'arme et de personnage", () => {
    expect(characterBuilds.length).toBeGreaterThan(50);
    expect(weaponBuilds.length).toBeGreaterThan(50);
  });

  it.each(allTables)("$label : cases 1 à 8, chacune une fois", ({ wedges }) => {
    const positions = (wedges.slots ?? []).map((slot) => slot.position).sort((a, b) => a - b);
    expect(positions).toEqual([...WEDGE_SLOT_POSITIONS]);
  });

  it.each(allTables)("$label : pièces connues du catalogue, pistes 1 à 4", ({ wedges }) => {
    for (const slot of wedges.slots ?? []) {
      if (slot.itemId !== null) expect(mods.has(slot.itemId), `case ${slot.position} : ${slot.itemId}`).toBe(true);
      if (slot.track != null) expect([1, 2, 3, 4], `piste de la case ${slot.position}`).toContain(slot.track);
    }
    if (wedges.centerItemId) expect(mods.has(wedges.centerItemId), `centre : ${wedges.centerItemId}`).toBe(true);
  });

  it.each(characterBuilds.filter(({ build }) => build.demonWedges))(
    "$label : pièces de perso, du bon élément, centre valide",
    ({ build }) => {
      const character = characters.get(build.characterId);
      expect(character, build.characterId).toBeDefined();
      const wedges = build.demonWedges!;
      // Un perso multi-élément (protagonistes) : le build vaut pour l'un de ses éléments.
      const elements = (character!.elements ?? [character!.element]).map((element) => element.key as ElementKey);
      const errorsByElement = elements.map((element) => {
        const errors = checkCharacterWedges(
          { element, slots: placed(wedges), centerItemId: wedges.centerItemId, centerTrack: wedges.centerTrack },
          resolve,
        );
        const center = wedges.centerItemId ? resolve(wedges.centerItemId) : null;
        if (center && !canEquipAsCenter(center, element)) errors.push(`centre ${wedges.centerItemId} refusé`);
        return errors;
      });
      const best = errorsByElement.reduce((a, b) => (b.length < a.length ? b : a));
      expect(best).toEqual([]);
    },
  );

  it.each([
    ...characterBuilds.flatMap(({ label, build }) =>
      [...(build.weapons?.melee ?? []), ...(build.weapons?.ranged ?? [])]
        .filter((weapon) => weapon.demonWedges)
        .map((weapon) => ({ label: `${label} > ${weapon.itemId}`, name: weapon.itemId, wedges: weapon.demonWedges! })),
    ),
    ...weaponBuilds.map(({ label, build }) => ({ label, name: build.weaponId, wedges: build.demonWedges })),
  ])("$label : pièces d'arme, sans doublon, pistes = polarité", ({ name, wedges }) => {
    expect(weaponTableErrors(name, wedges)).toEqual([]);
  });
});
