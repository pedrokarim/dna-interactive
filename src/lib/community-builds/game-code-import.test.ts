import { describe, expect, it } from "vitest";
import { getBuilderOptions } from "./options";
import { planGameCodeImport, type GameCodeImportContext } from "./game-code-import";

const options = getBuilderOptions("fr");
const context = (characterId: string, element: GameCodeImportContext["element"]): GameCodeImportContext => ({
  characters: options.characters,
  weapons: options.weapons,
  mods: options.mods,
  weaponWedges: options.weaponWedges,
  characterId,
  element,
});

// Codes copiés en jeu (voir game-code.test.ts).
const SPLISE_CODE = "C035Z142U17BI13OX13LY13XG13XG13XG13XG13XE";
const REQUIEM_CODE = "W0FW714WI14WG14WC0X6J14WH0XFY14WF0X6I";
const CONSONANCE_CODE = "U000016FU16FW16FT16IM";

describe("import d'un code du jeu dans le builder", () => {
  it("remplit les huit cases et le centre du bon personnage", () => {
    const plan = planGameCodeImport(SPLISE_CODE, context("char-splise", "Thunder"));
    expect(plan.status).toBe("character");
    if (plan.status !== "character") return;
    expect(plan.slots.map((slot) => [slot.position, slot.item.id])).toEqual([
      [1, "mods-51942"],
      [2, "mods-51441"],
      [3, "mods-51334"],
      [4, "mods-56142"],
      [5, "mods-51748"],
      [6, "mods-51748"],
      [7, "mods-51748"],
      [8, "mods-51748"],
    ]);
    expect(plan.center?.id).toBe("mods-51746");
    expect(plan.unknown + plan.skipped).toBe(0);
  });

  it("propose de passer sur le personnage du code quand un autre est ouvert", () => {
    const plan = planGameCodeImport(SPLISE_CODE, context("char-aote", "Wind"));
    expect(plan).toMatchObject({ status: "otherCharacter", characterId: "char-splise", element: "Thunder" });
  });

  it("retrouve l'élément d'un protagoniste à son charId", () => {
    const female = options.characters.find((c) => c.id === "char-protagonist-female")!;
    expect(female.gameCharIds).toEqual({ Dark: 1201, Light: 1601 });
    // 018H = 1601, Vita Lumino.
    const plan = planGameCodeImport("C018H", context("char-protagonist-female", "Dark"));
    expect(plan).toMatchObject({ status: "otherCharacter", characterId: "char-protagonist-female", element: "Light" });
  });

  it("retrouve l'arme d'un code d'arme, avec ses huit pièces", () => {
    const plan = planGameCodeImport(REQUIEM_CODE, context("char-aote", "Wind"));
    expect(plan.status).toBe("weapon");
    if (plan.status !== "weapon") return;
    expect(plan.weapon.id).toBe("weapons-20599");
    expect(plan.slots).toHaveLength(8);
    expect(plan.unknown + plan.skipped).toBe(0);
  });

  it("pose un code de consonance sur l'arme de consonance du personnage ouvert", () => {
    const psyche = options.characters.find((c) => c.id === "char-saiqi")!;
    const element = psyche.elements[0].key;
    const plan = planGameCodeImport(CONSONANCE_CODE, context("char-saiqi", element));
    expect(plan.status).toBe("consonance");
    if (plan.status !== "consonance") return;
    expect(plan.weapon.id).toBe(psyche.consonanceByElement[element]?.id);
    expect(plan.slots.map((slot) => [slot.position, slot.item.id])).toEqual([
      [1, "mods-55002"],
      [2, "mods-55001"],
      [3, "mods-55102"],
      [4, "mods-55004"],
    ]);
    // Le code ne dit pas à qui il appartient : sans consonance, on le dit.
    expect(planGameCodeImport(CONSONANCE_CODE, context("char-aote", "Wind"))).toEqual({ status: "noConsonance" });
  });

  it("compte à part les pièces inconnues et signale une cible inconnue", () => {
    // ZZZZ : un ID de pièce qui n'existe pas.
    const plan = planGameCodeImport("W0FW7ZZZZ14WG", context("char-aote", "Wind"));
    expect(plan).toMatchObject({ status: "weapon", unknown: 1, skipped: 0 });
    expect(planGameCodeImport("WZZZZ14WI", context("char-aote", "Wind"))).toEqual({ status: "unknownTarget", kind: "weapon", targetId: 1679615 });
    expect(planGameCodeImport("C0000", context("char-aote", "Wind"))).toEqual({ status: "unknownTarget", kind: "character", targetId: 0 });
    expect(planGameCodeImport("   ", context("char-aote", "Wind"))).toEqual({ status: "empty" });
  });
});
