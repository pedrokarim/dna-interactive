"use client";

import { useTranslations } from "next-intl";
import { Languages, X } from "lucide-react";
import { getLanguageLabel } from "@/lib/items/catalog";
import { DnaSelect } from "@/components/dna/Select";
import { FilterRow } from "@/components/list/ListToolbar";

/** Langues affichées sur les cartes (objets, plans) : étiquettes retirables et ajout par liste. */
export default function LanguageFilterRow({
  selected,
  available,
  onAdd,
  onRemove,
}: {
  selected: string[];
  available: string[];
  onAdd: (code: string) => void;
  onRemove: (code: string) => void;
}) {
  const tc = useTranslations("common");
  const unselected = available.filter((code) => !selected.includes(code));
  return (
    <FilterRow label={tc("displayedLanguages")} icon={<Languages className="h-3.5 w-3.5 text-gold/80" />}>
      {selected.map((code) => (
        <span
          key={code}
          className="inline-flex items-center gap-1.5 rounded-sm border border-gold/35 bg-gold/10 px-2.5 py-1 text-[0.74rem] text-gold"
        >
          {getLanguageLabel(code)}
          {selected.length > 1 ? (
            <button
              type="button"
              onClick={() => onRemove(code)}
              className="rounded-full p-0.5 text-gold/80 transition-colors hover:bg-gold/20 hover:text-parch"
              aria-label={`${tc("remove")} ${getLanguageLabel(code)}`}
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </span>
      ))}
      {unselected.length > 0 ? (
        <DnaSelect
          value=""
          onChange={(event) => {
            if (event.target.value) onAdd(event.target.value);
          }}
          aria-label={tc("addLanguage")}
          density="sm"
          className="rounded-sm border border-white/10 bg-panel py-1 pl-2 text-xs text-parch outline-none"
        >
          <option value="">{tc("addLanguage")}</option>
          {unselected.map((code) => (
            <option key={code} value={code}>
              {getLanguageLabel(code)}
            </option>
          ))}
        </DnaSelect>
      ) : null}
    </FilterRow>
  );
}
