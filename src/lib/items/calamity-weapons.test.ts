import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  defaultPotentialOrder,
  pickPotentialNode,
  potentialOrderError,
} from "./calamity-weapons";

// Les chemins saisis dans le builder suivent la même règle que ceux des builds
// officiels : on vérifie ceux-ci avec, pour que la règle ne dérive pas de la
// forme déjà publiée.

type WeaponWithPath = { itemId: string; potentialOrder: number[] };

function collectPaths(value: unknown, found: WeaponWithPath[]): void {
  if (Array.isArray(value)) {
    for (const entry of value) collectPaths(entry, found);
    return;
  }
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (typeof record.itemId === "string" && Array.isArray(record.potentialOrder)) {
    found.push({ itemId: record.itemId, potentialOrder: record.potentialOrder as number[] });
  }
  for (const entry of Object.values(record)) collectPaths(entry, found);
}

const buildsDir = path.join(process.cwd(), "src/data/characters/builds");
const officialPaths = readdirSync(buildsDir)
  .filter((file) => file.endsWith(".json"))
  .flatMap((file) => {
    const found: WeaponWithPath[] = [];
    collectPaths(JSON.parse(readFileSync(path.join(buildsDir, file), "utf8")), found);
    return found.map((entry) => ({ file, ...entry }));
  });

describe("chemin de Potentiel", () => {
  it("trouve des chemins dans les builds officiels", () => {
    expect(officialPaths.length).toBeGreaterThan(10);
  });

  it.each(officialPaths.map((entry) => [`${entry.file} ${entry.itemId}`, entry] as const))(
    "%s respecte la règle",
    (_label, entry) => {
      expect(potentialOrderError(entry.itemId, entry.potentialOrder)).toBeNull();
    },
  );

  it("part de la première branche à chaque palier", () => {
    expect(defaultPotentialOrder("weapons-10199")).toEqual([
      10199001, 10199002, 10199004, 10199006, 10199008, 10199010,
    ]);
  });

  it("remplace seulement le nœud du palier cliqué", () => {
    const start = defaultPotentialOrder("weapons-10199");
    expect(pickPotentialNode("weapons-10199", start, 10199005)).toEqual([
      10199001, 10199002, 10199005, 10199006, 10199008, 10199010,
    ]);
  });

  it("ne crée pas de chemin sur un clic au palier 0 ou V", () => {
    expect(pickPotentialNode("weapons-10199", null, 10199001)).toBeNull();
    expect(pickPotentialNode("weapons-10199", null, 10199010)).toBeNull();
  });

  it("crée le chemin au premier vrai choix", () => {
    expect(pickPotentialNode("weapons-10199", null, 10199003)).toEqual([
      10199001, 10199003, 10199004, 10199006, 10199008, 10199010,
    ]);
  });

  it("refuse un chemin incomplet, hors de l'arbre ou dans le désordre", () => {
    expect(potentialOrderError("weapons-10199", [10199001, 10199002])).not.toBeNull();
    expect(
      potentialOrderError("weapons-10199", [10199001, 10299002, 10199004, 10199006, 10199008, 10199010]),
    ).not.toBeNull();
    expect(
      potentialOrderError("weapons-10199", [10199002, 10199001, 10199004, 10199006, 10199008, 10199010]),
    ).not.toBeNull();
    expect(
      potentialOrderError("weapons-10199", [10199001, 10199002, 10199003, 10199006, 10199008, 10199010]),
    ).not.toBeNull();
  });

  it("refuse un chemin sur une arme sans arbre", () => {
    expect(potentialOrderError("weapons-10101", [1, 2, 3, 4, 5, 6])).not.toBeNull();
  });
});
