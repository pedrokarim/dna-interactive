import { describe, expect, it } from "vitest";
import splise from "@/data/characters/builds/char-splise.json";
import requiem from "@/data/weapons/builds/weapons-20599.json";
import steelBlade from "@/data/weapons/builds/weapons-10199-complete.json";
import { characterGameCode, decodeGameCode, encodeGameCode, weaponGameCode } from "./game-code";

// Codes copiés en jeu par Karim le 30/11/2026, sur des ensembles montés à
// l'identique de nos builds (captures dans public/assets/guides/game-code/).
const SPLISE_CODE = "C035Z142U17BI13OX13LY13XG13XG13XG13XG13XE";
const REQUIEM_CODE = "W0FW714WI14WG14WC0X6J14WH0XFY14WF0X6I";
const STEEL_BLADE_CODE = "W07VB14QP0WEU144O0WKB25XN144R144Q144N";

describe("code communautaire du jeu", () => {
  it("redonne le code du jeu pour un build de personnage, centre compris", () => {
    const build = splise[0];
    expect(characterGameCode(4103, build.demonWedges.slots, build.demonWedges.centerItemId)).toBe(SPLISE_CODE);
  });

  it("redonne le code du jeu pour des builds d'arme", () => {
    expect(weaponGameCode(requiem.weaponId, requiem.demonWedges.slots)).toBe(REQUIEM_CODE);
    expect(weaponGameCode(steelBlade.weaponId, steelBlade.demonWedges.slots)).toBe(STEEL_BLADE_CODE);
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

  it("refuse ce que le jeu refuserait, et signale les armes de consonance à part", () => {
    expect(decodeGameCode("")).toEqual({ ok: false, error: "empty" });
    expect(decodeGameCode("U01AB0000")).toEqual({ ok: false, error: "consonance" });
    for (const value of ["X0FW714WI", "W0FW714W", "W0FW7-4WI", `${REQUIEM_CODE}0000`, "W0000"]) {
      expect(decodeGameCode(value)).toEqual({ ok: false, error: "invalid" });
    }
  });

  it("n'émet aucun code pour un build vide", () => {
    expect(weaponGameCode("weapons-20599", [])).toBeNull();
    expect(characterGameCode(4103, [{ position: 1, itemId: null }], null)).toBeNull();
  });
});
