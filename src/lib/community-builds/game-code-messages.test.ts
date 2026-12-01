import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { locales } from "@/i18n/config";

// Les messages du code du jeu portent des `select` et des `plural` ICU : une
// accolade de trop ne casse ni le typecheck ni le build, seulement l'affichage.
// On formate chaque clé dans les 7 langues avec des valeurs d'exemple.
const VALUES = {
  name: "Rhythm",
  weapon: "Endless Enigma",
  other: "Requiem",
  letter: "X",
  characters: "- É",
  length: 38,
  expected: 41,
  id: 1234,
  count: 2,
  consonance: "Icarus",
  target: "weapon",
};

describe("messages du code du jeu", () => {
  for (const locale of locales) {
    it(`se formatent en ${locale}`, async () => {
      const messages = (await import(`../../messages/${locale}.json`)).default;
      const keys = Object.keys(messages.gameCode);
      expect(keys.length).toBeGreaterThan(40);
      const t = createTranslator({ locale, messages, namespace: "gameCode" });
      for (const key of keys) {
        for (const kind of ["character", "weapon", "consonance"]) {
          const text = t(key as never, { ...VALUES, kind } as never);
          expect(text, `${locale}.${key}`).not.toMatch(/gameCode\.|[{}]/);
        }
      }
    });
  }
});
