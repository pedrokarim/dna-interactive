"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardPaste } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { DnaButton } from "@/components/dna/Button";
import { DnaField } from "@/components/dna/Field";
import { decodeDyeCode, type DyeCodeError } from "@/lib/cosmetics/dye-code";
import type { DyeTargetView } from "@/lib/cosmetics/dye-view";

/** Un code de teinture collé ouvre la fiche de son apparence, couleurs comprises. */
export default function DyeCodeLookup({ targets }: { targets: DyeTargetView[] }) {
  const t = useTranslations("dyeCode");
  const router = useRouter();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  function errorText(reason: DyeCodeError): string {
    if (reason.reason === "prefix") return t("errorPrefix", { letter: reason.letter });
    if (reason.reason === "characters") return t("errorCharacters", { characters: reason.characters });
    if (reason.reason === "length") return t("errorLength", { length: reason.length });
    return t("errorEmpty");
  }

  function open() {
    const decoded = decodeDyeCode(input);
    if (!decoded.ok) {
      setError(errorText(decoded.error));
      return;
    }
    const target = targets.find((entry) => entry.kind === decoded.plan.kind && entry.skinId === decoded.plan.skinId);
    if (!target) {
      setError(t("unknownSkin", { id: decoded.plan.skinId }));
      return;
    }
    router.push(`${target.href}?dye=${input.replace(/\s+/g, "").toUpperCase()}`);
  }

  return (
    <div>
      <p className="max-w-2xl text-sm text-parch/80">{t("lookupIntro")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <DnaField
          icon={<ClipboardPaste className="h-4 w-4" aria-hidden />}
          wrapClassName="w-full max-w-[32rem]"
          className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") open();
          }}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          spellCheck={false}
          autoComplete="off"
        />
        <DnaButton variant="gold" size="sm" onClick={open} disabled={!input.trim()}>
          {t("lookupButton")}
        </DnaButton>
      </div>
      {error ? (
        <p role="status" className="mt-2 max-w-2xl text-sm text-crimson-bright">
          {error}
        </p>
      ) : null}
    </div>
  );
}
