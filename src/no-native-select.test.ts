/**
 * Une liste déroulante passe toujours par `DnaSelect` (`src/components/dna/Select.tsx`).
 *
 * Un `<select>` écrit à la main garde la flèche native du navigateur : mal
 * centrée, d'une taille qui ne suit pas le champ, différente d'un navigateur à
 * l'autre. Karim l'a relevé le 29/11/2026 sur le tri « Par id » des listes, à
 * côté du bouton « Filtres » dont le chevron, lui, était bien posé ; 17 listes
 * déroulantes du site étaient dans ce cas.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "src");
const ALLOWED = new Set(["components/dna/Select.tsx"]);

function listTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listTsx(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

describe("listes déroulantes", () => {
  it("aucun <select> natif hors de DnaSelect", () => {
    const offenders = listTsx(ROOT)
      .map((path) => relative(ROOT, path).replaceAll("\\", "/"))
      .filter((path) => !ALLOWED.has(path))
      .flatMap((path) =>
        readFileSync(join(ROOT, path), "utf8")
          .split(/\r?\n/)
          .flatMap((line, index) => (/<select[\s>]/.test(line) ? [`${path}:${index + 1}`] : [])),
      );
    expect(offenders, "Remplacer ces <select> par <DnaSelect> (src/components/dna/Select.tsx)").toEqual([]);
  });
});
