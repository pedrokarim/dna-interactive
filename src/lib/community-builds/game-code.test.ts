import { describe, expect, it } from "vitest";
import splise from "@/data/characters/builds/char-splise.json";
import requiem from "@/data/weapons/builds/weapons-20599.json";
import endlessEnigma from "@/data/weapons/builds/weapons-10199-complete.json";
import {
  GAME_CODE_LENGTH,
  characterGameCode,
  consonanceGameCode,
  decodeGameCode,
  encodeGameCode,
  weaponGameCode,
} from "./game-code";

// Codes copiés en jeu par Karim le 30/11/2026, sur des ensembles montés à
// l'identique de nos builds.
const SPLISE_CODE = "C035Z142U17BI13OX13LY13XG13XG13XG13XG13XE";
const REQUIEM_CODE = "W0FW714WI14WG14WC0X6J14WH0XFY14WF0X6I";
const ENDLESS_ENIGMA_CODE = "W07VB14QP0WEU144O0WKB25XN144R144Q144N";
// Arme de consonance, copiée en jeu le 30/11/2026. De gauche à droite à l'écran :
// Concentration (55002), Fulgurance (55001), Pénétration (55102), Célérité (55004).
const CONSONANCE_CODE = "U000016FU16FW16FT16IM";
const CONSONANCE_SLOTS = ["mods-55002", "mods-55001", "mods-55102", "mods-55004"];

describe("code communautaire du jeu", () => {
  it("redonne le code du jeu pour un build de personnage, centre compris", () => {
    const build = splise[0];
    expect(characterGameCode(4103, build.demonWedges.slots, build.demonWedges.centerItemId)).toBe(SPLISE_CODE);
  });

  it("redonne le code du jeu pour des builds d'arme", () => {
    expect(weaponGameCode(requiem.weaponId, requiem.demonWedges.slots)).toBe(REQUIEM_CODE);
    expect(weaponGameCode(endlessEnigma.weaponId, endlessEnigma.demonWedges.slots)).toBe(ENDLESS_ENIGMA_CODE);
  });

  it("replace chaque pièce à sa position du site en lisant un code", () => {
    const result = decodeGameCode(SPLISE_CODE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code.kind).toBe("character");
    expect(result.code.targetId).toBe(4103);
    expect(result.code.centerModId).toBe(51746);
    expect(result.code.slots.map((slot) => [slot.position, `mods-${slot.modId}`])).toEqual(
      splise[0].demonWedges.slots.map((slot) => [slot.position, slot.itemId]),
    );
  });

  it("lit et redonne le code d'une arme de consonance, sans ID d'arme", () => {
    expect(consonanceGameCode(CONSONANCE_SLOTS)).toBe(CONSONANCE_CODE);
    const result = decodeGameCode(CONSONANCE_CODE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code.kind).toBe("consonance");
    expect(result.code.targetId).toBe(0);
    expect(result.code.slots.map((slot) => `mods-${slot.modId}`)).toEqual(CONSONANCE_SLOTS);
    expect(consonanceGameCode([])).toBeNull();
  });

  it("garde les cases vides vides, dans les deux sens", () => {
    const code = encodeGameCode({ kind: "weapon", targetId: 20599, slots: [{ position: 4, modId: 53008 }], centerModId: null });
    expect(code).toBe("W0FW7000014WG000000000000000000000000");
    const result = decodeGameCode(code!);
    expect(result.ok && result.code.slots).toEqual([{ position: 4, modId: 53008 }]);
  });

  it("tolère les espaces et les minuscules d'un copier-coller", () => {
    const result = decodeGameCode(`  ${REQUIEM_CODE.toLowerCase().slice(0, 9)} ${REQUIEM_CODE.slice(9)}\n`);
    expect(result.ok && result.code.targetId).toBe(20599);
  });

  it("dit pourquoi un texte n'est pas un code du jeu", () => {
    expect(decodeGameCode("")).toEqual({ ok: false, error: { reason: "empty" } });
    expect(decodeGameCode("X0FW714WI")).toEqual({ ok: false, error: { reason: "prefix", letter: "X" } });
    expect(decodeGameCode("W0FW7-4WÉ")).toEqual({ ok: false, error: { reason: "characters", characters: "- É" } });
    // Coupé au copier-coller, puis collé deux fois.
    expect(decodeGameCode("W0FW714W")).toEqual({ ok: false, error: { reason: "length", length: 8, kind: "weapon" } });
    expect(decodeGameCode(`${REQUIEM_CODE}0000`)).toEqual({ ok: false, error: { reason: "length", length: 41, kind: "weapon" } });
    expect(decodeGameCode(SPLISE_CODE + "1")).toEqual({ ok: false, error: { reason: "length", length: 42, kind: "character" } });
    expect(decodeGameCode(`${CONSONANCE_CODE}16IM`)).toEqual({ ok: false, error: { reason: "length", length: 25, kind: "consonance" } });
    expect(GAME_CODE_LENGTH).toEqual({
      character: SPLISE_CODE.length,
      weapon: REQUIEM_CODE.length,
      consonance: CONSONANCE_CODE.length,
    });
  });

  it("reconnaît un code de teinture d'apparence, qui partage les lettres C et W", () => {
    // Copié en jeu le 01/12/2026, écran Teinture : apparence 530102, 9 zones sans teinte.
    expect(decodeGameCode("C000000BD12000000000000000000")).toEqual({ ok: false, error: { reason: "dye" } });
    expect(decodeGameCode("W0000000FIH0102")).toEqual({ ok: false, error: { reason: "dye" } });
    expect(decodeGameCode("H00000012340A")).toEqual({ ok: false, error: { reason: "dye" } });
    // Les codes de Demon Wedges ne commencent jamais par 0000 après la lettre.
    expect(decodeGameCode(SPLISE_CODE).ok).toBe(true);
    expect(decodeGameCode(REQUIEM_CODE).ok).toBe(true);
  });

  it("n'émet aucun code pour un build vide", () => {
    expect(weaponGameCode("weapons-20599", [])).toBeNull();
    expect(characterGameCode(4103, [{ position: 1, itemId: null }], null)).toBeNull();
  });
});
