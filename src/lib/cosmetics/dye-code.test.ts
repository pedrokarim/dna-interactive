import { describe, expect, it } from "vitest";
import {
  decodeDyeCode,
  dyeColorsForPart,
  dyePartCount,
  dyeUsage,
  encodeDyeCode,
  looksLikeDyeCode,
  normalizeDyePlan,
} from "@/lib/cosmetics/dye-code";

// Copié en jeu le 01/12/2026, écran Teinture : Valse mécanique de Psyche, aucune zone teinte.
const PSYCHE_CODE = "C000000BD12000000000000000000";

describe("code de teinture du jeu", () => {
  it("lit le code copié en jeu", () => {
    expect(decodeDyeCode(PSYCHE_CODE)).toEqual({
      ok: true,
      plan: { kind: "outfit", skinId: 530102, colors: Array(9).fill(null) },
    });
  });

  it("redonne le même code, couleurs comprises", () => {
    const plan = { kind: "outfit" as const, skinId: 530102, colors: [1001, null, 1022, 1063, null, null, null, 1024, null] };
    const code = encodeDyeCode(plan);
    expect(code).toBe("C000000BD12RT00SETJ000000SG00");
    expect(decodeDyeCode(code!)).toEqual({ ok: true, plan });
  });

  it("reconnaît les trois types d'apparence", () => {
    expect(decodeDyeCode("h00000012340a")).toMatchObject({ ok: true, plan: { kind: "hairstyle", skinId: 1 * 36 ** 3 + 2 * 36 ** 2 + 3 * 36 + 4 } });
    expect(decodeDyeCode("W0000000FIH0102")).toMatchObject({ ok: true, plan: { kind: "weaponSkin", colors: [1, 2] } });
  });

  it("dit pourquoi un texte n'est pas un code de teinture", () => {
    expect(decodeDyeCode(" ")).toEqual({ ok: false, error: { reason: "empty" } });
    expect(decodeDyeCode("U000016FU16FW16FT16IM")).toEqual({ ok: false, error: { reason: "prefix", letter: "U" } });
    expect(decodeDyeCode("C000000BD12-0")).toEqual({ ok: false, error: { reason: "characters", characters: "-" } });
    expect(decodeDyeCode(`${PSYCHE_CODE}0`)).toEqual({ ok: false, error: { reason: "length", length: 30 } });
  });

  it("ne confond pas un code de teinture avec un code de Demon Wedges", () => {
    expect(looksLikeDyeCode(PSYCHE_CODE)).toBe(true);
    expect(looksLikeDyeCode("H00000012340A")).toBe(true);
    // Codes de Demon Wedges copiés en jeu : personnage (Rhythm) et consonance.
    expect(looksLikeDyeCode("C035Z142U17BI13OX13LY13XG13XG13XG13XG13XE")).toBe(false);
    expect(looksLikeDyeCode("U000016FU16FW16FT16IM")).toBe(false);
  });

  it("suit le nuancier du jeu, zone 8 d'une tenue comprise", () => {
    expect([dyePartCount("outfit"), dyePartCount("hairstyle"), dyePartCount("weaponSkin")]).toEqual([9, 6, 4]);
    expect(dyeColorsForPart("outfit", 0)).toHaveLength(63);
    expect(dyeColorsForPart("outfit", 7).map((color) => color.id)).toEqual([1022, 1023, 1024, 1025, 1026, 1027]);
    expect(dyeColorsForPart("weaponSkin", 3)).toHaveLength(63);
  });

  it("compte les teintures consommées, celles d'une coiffure à part", () => {
    expect(dyeUsage({ kind: "outfit", skinId: 1, colors: [1001, 1002, null, 1040] })).toEqual([
      { dyeId: 30102, zones: 2 },
      { dyeId: 30115, zones: 1 },
    ]);
    expect(dyeUsage({ kind: "hairstyle", skinId: 1, colors: [1001, 1040] })).toEqual([
      { dyeId: 30118, zones: 1 },
      { dyeId: 30119, zones: 1 },
    ]);
  });

  it("ramène un code au nombre de zones de son type", () => {
    expect(normalizeDyePlan({ kind: "weaponSkin", skinId: 1, colors: [1001, 9999, null, 1002, 1003, 1004] }).colors).toEqual([
      1001,
      null,
      null,
      1002,
    ]);
  });
});
