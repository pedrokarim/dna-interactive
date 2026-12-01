import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { locales } from "@/i18n/config";

// Les textes de l'outil de teinture portent des `plural` ICU : une accolade de trop ne
// casse ni le typecheck ni le build, seulement l'affichage. On formate chaque clé.
const VALUES = { count: 2, letter: "X", characters: "- É", length: 30, name: "Valse", id: 530102, number: 3, color: "Lac", dye: "Lac", index: 1 };

describe("messages de l'outil de teinture", () => {
  for (const locale of locales) {
    it(`se formatent en ${locale}`, async () => {
      const messages = (await import(`../../messages/${locale}.json`)).default;
      const keys = Object.keys(messages.dyeCode);
      expect(keys.length).toBeGreaterThan(30);
      const t = createTranslator({ locale, messages, namespace: "dyeCode" });
      for (const key of keys) {
        for (const count of [0, 1, 2]) {
          const text = t(key as never, { ...VALUES, count } as never);
          expect(text, `${locale}.${key}`).not.toMatch(/dyeCode\.|[{}]/);
        }
      }
    });
  }
});
