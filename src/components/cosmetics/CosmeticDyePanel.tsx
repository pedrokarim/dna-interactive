"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ClipboardCopy, ClipboardPaste, Link2, RotateCcw } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { DnaPanel } from "@/components/dna/Panel";
import { DnaSectionLabel } from "@/components/dna/SectionLabel";
import { DnaButton } from "@/components/dna/Button";
import { DnaField } from "@/components/dna/Field";
import { DnaItemIcon } from "@/components/dna/ItemIcon";
import { cn } from "@/components/dna/cn";
import { captureAnalytics } from "@/lib/analytics";
import {
  DYE_COLOR_COUNT,
  DYE_COLORS_PER_ROW,
  decodeDyeCode,
  dyeColorCss,
  dyeColorsForPart,
  dyeItemFor,
  dyePartCount,
  dyeUsage,
  encodeDyeCode,
  getDyeColor,
  normalizeDyePlan,
  type DyeCodeError,
  type DyeKind,
} from "@/lib/cosmetics/dye-code";
import type { DyeItemView, DyeTargetView } from "@/lib/cosmetics/dye-view";

/**
 * « Teinture de base : Sel marin » → « Sel marin » : le nuancier n'a la place que pour
 * la teinte. Le séparateur change selon la langue (« : », « ‐ » en japonais, « · » en
 * coréen et en chinois).
 */
function shortDyeName(name: string): string {
  return name.split(/\s*[:：‐·]\s*/).pop() || name;
}

type Notice =
  | { kind: "error"; text: string }
  | { kind: "info"; text: string; target?: { href: string; name: string } }
  | { kind: "success"; text: string };

/**
 * Teintures d'une tenue, d'une coiffure ou d'un skin d'arme : lire un code copié dans
 * l'écran Teinture du jeu, changer les couleurs zone par zone, recopier le code pour le
 * jeu ou un lien vers cette fiche (`?dye=`).
 */
export default function CosmeticDyePanel({
  kind,
  skinId,
  dyeItems,
  targets,
}: {
  kind: DyeKind;
  skinId: number;
  dyeItems: Record<number, DyeItemView>;
  targets: DyeTargetView[];
}) {
  const t = useTranslations("dyeCode");
  const searchParams = useSearchParams();
  const partCount = dyePartCount(kind);

  // Un lien partagé (`?dye=`) arrive avec ses couleurs, s'il est bien celui de cette fiche.
  const [colors, setColors] = useState<(number | null)[]>(() => {
    const shared = searchParams.get("dye");
    const decoded = shared ? decodeDyeCode(shared) : null;
    if (decoded?.ok && decoded.plan.kind === kind && decoded.plan.skinId === skinId) {
      return normalizeDyePlan(decoded.plan).colors;
    }
    return Array(partCount).fill(null);
  });
  const [activePart, setActivePart] = useState(0);
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const plan = useMemo(() => ({ kind, skinId, colors }), [kind, skinId, colors]);
  const code = encodeDyeCode(plan);
  const usage = dyeUsage(plan);
  const isDyed = colors.some((id) => id != null);
  const partColors = dyeColorsForPart(kind, activePart);
  const rows = useMemo(() => {
    const chunks = [];
    for (let index = 0; index < partColors.length; index += DYE_COLORS_PER_ROW) {
      chunks.push(partColors.slice(index, index + DYE_COLORS_PER_ROW));
    }
    return chunks;
  }, [partColors]);

  function errorText(error: DyeCodeError): string {
    if (error.reason === "prefix") return t("errorPrefix", { letter: error.letter });
    if (error.reason === "characters") return t("errorCharacters", { characters: error.characters });
    if (error.reason === "length") return t("errorLength", { length: error.length });
    return t("errorEmpty");
  }

  function readCode() {
    setCopied(null);
    const decoded = decodeDyeCode(input);
    if (!decoded.ok) {
      setNotice({ kind: "error", text: errorText(decoded.error) });
      return;
    }
    const { plan: read } = decoded;
    if (read.kind !== kind || read.skinId !== skinId) {
      const target = targets.find((entry) => entry.kind === read.kind && entry.skinId === read.skinId);
      const cleaned = input.replace(/\s+/g, "").toUpperCase();
      setNotice(
        target
          ? { kind: "info", text: t("otherSkin", { name: target.name }), target: { href: `${target.href}?dye=${cleaned}`, name: target.name } }
          : { kind: "error", text: t("unknownSkin", { id: read.skinId }) },
      );
      return;
    }
    setColors(normalizeDyePlan(read).colors);
    setActivePart(0);
    setNotice({ kind: "success", text: t("read", { count: read.colors.filter((id) => id != null).length }) });
    captureAnalytics("dye_code_read", { kind });
  }

  function setPartColor(colorId: number | null) {
    setColors((current) => current.map((id, index) => (index === activePart ? colorId : id)));
    setCopied(null);
  }

  async function copy(what: "code" | "link") {
    if (!code) return;
    const text = what === "code" ? code : `${window.location.origin}${window.location.pathname}?dye=${code}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setNotice({ kind: "error", text: t("copyFailed") });
    }
    captureAnalytics("dye_code_copied", { kind, what });
  }

  return (
    <DnaPanel className="p-4 md:p-6">
      <DnaSectionLabel>{t("title")}</DnaSectionLabel>
      <p className="mt-2 max-w-3xl text-sm text-muted">{t("intro", { count: partCount })}</p>

      {/* Lire un code du jeu */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <DnaField
          icon={<ClipboardPaste className="h-4 w-4" aria-hidden />}
          wrapClassName="w-full max-w-[32rem]"
          className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") readCode();
          }}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          spellCheck={false}
          autoComplete="off"
        />
        <DnaButton variant="gold" size="sm" onClick={readCode} disabled={!input.trim()}>
          {t("readButton")}
        </DnaButton>
      </div>
      {notice ? (
        <p
          role="status"
          className={cn(
            "mt-2 max-w-3xl text-sm",
            notice.kind === "error" ? "text-crimson-bright" : notice.kind === "success" ? "text-gold" : "text-parch/85",
          )}
        >
          {notice.text}{" "}
          {notice.kind === "info" && notice.target ? (
            <Link href={notice.target.href} className="text-gold underline-offset-2 hover:underline">
              {t("openOther", { name: notice.target.name })}
            </Link>
          ) : null}
        </p>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Zones */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-base text-parch">{t("zonesTitle")}</h3>
            {isDyed ? (
              <button
                type="button"
                onClick={() => {
                  setColors(Array(partCount).fill(null));
                  setCopied(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-gold-bright"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                {t("resetAll")}
              </button>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={t("zonesTitle")}>
            {colors.map((id, index) => {
              const color = getDyeColor(id);
              const dye = color ? dyeItems[dyeItemFor(kind, color)] : null;
              const label = t("zoneLabel", { number: index + 1, color: dye?.name ?? t("original") });
              return (
                <button
                  key={index}
                  type="button"
                  role="radio"
                  aria-checked={index === activePart}
                  aria-label={label}
                  title={label}
                  onClick={() => setActivePart(index)}
                  className={cn(
                    "flex w-12 flex-col items-center gap-1 rounded-md border p-1 transition-colors",
                    index === activePart ? "border-gold/70 bg-gold/10" : "border-white/10 bg-ink/50 hover:border-gold/35",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("block h-7 w-7 rounded-full border border-white/25", !color && "dna-dye-original")}
                    style={color ? { backgroundColor: dyeColorCss(color) } : undefined}
                  />
                  <span className="text-xs tabular-nums text-parch/85">{index + 1}</span>
                </button>
              );
            })}
          </div>

          {/* Nuancier de la zone choisie, trois couleurs par teinture comme en jeu */}
          <h4 className="mt-5 text-sm text-parch/85">{t("paletteTitle", { number: activePart + 1 })}</h4>
          {kind === "outfit" && partColors.length < DYE_COLOR_COUNT ? (
            <p className="mt-1 text-xs text-muted">{t("restrictedPart")}</p>
          ) : null}
          <button
            type="button"
            onClick={() => setPartColor(null)}
            aria-pressed={colors[activePart] == null}
            className={cn(
              "mt-3 inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors",
              colors[activePart] == null ? "border-gold/70 bg-gold/10 text-parch" : "border-white/10 text-muted hover:border-gold/35",
            )}
          >
            <span aria-hidden className="dna-dye-original block h-5 w-5 rounded-full border border-white/25" />
            {t("original")}
          </button>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {rows.map((row) => {
              const dye = dyeItems[dyeItemFor(kind, row[0])];
              return (
                <li key={row[0].id} className="flex min-w-0 items-center gap-2 rounded-md border border-white/10 bg-ink/40 px-2 py-1.5">
                  {dye?.icon ? (
                    <DnaItemIcon src={dye.icon} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate text-xs text-parch/85" title={dye?.name}>
                    {dye ? shortDyeName(dye.name) : null}
                  </span>
                  <span className="flex shrink-0 gap-1.5">
                    {row.map((color, index) => {
                      const selected = colors[activePart] === color.id;
                      const label = t("colorLabel", { dye: dye?.name ?? "", index: index + 1 });
                      return (
                        <button
                          key={color.id}
                          type="button"
                          onClick={() => setPartColor(color.id)}
                          aria-pressed={selected}
                          aria-label={label}
                          title={label}
                          className={cn(
                            "h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                            selected ? "border-gold-bright" : "border-white/20",
                          )}
                          style={{ backgroundColor: dyeColorCss(color) }}
                        />
                      );
                    })}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Code et teintures consommées */}
        <div className="min-w-0 space-y-5">
          <div>
            <h3 className="font-display text-base text-parch">{t("codeTitle")}</h3>
            <p className="mt-2 break-all rounded-md border border-white/15 bg-ink/60 px-3 py-2 font-mono text-sm text-parch">{code}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <DnaButton variant="gold" size="sm" icon={<ClipboardCopy className="h-3.5 w-3.5" aria-hidden />} onClick={() => copy("code")}>
                {t("copyCode")}
              </DnaButton>
              <DnaButton size="sm" icon={<Link2 className="h-3.5 w-3.5" aria-hidden />} onClick={() => copy("link")} disabled={!isDyed}>
                {t("copyLink")}
              </DnaButton>
            </div>
            {copied ? (
              <p role="status" className="mt-2 text-xs text-gold">
                {copied === "code" ? t("copiedCode") : t("copiedLink")}
              </p>
            ) : null}
            <p className="mt-3 text-xs text-muted">{t("howToImport")}</p>
          </div>

          <div>
            <h3 className="font-display text-base text-parch">{t("usageTitle")}</h3>
            {usage.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t("usageEmpty")}</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {usage.map(({ dyeId, zones }) => {
                  const dye = dyeItems[dyeId];
                  return (
                    <li key={dyeId} className="min-w-0">
                      <Link
                        href={dye?.href ?? "/cosmetics/dyes"}
                        className="flex min-w-0 items-center gap-2 rounded-md border border-white/10 bg-ink/40 px-2 py-1.5 transition-colors hover:border-gold/40"
                      >
                        {dye?.icon ? (
                          <DnaItemIcon src={dye.icon} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
                        ) : null}
                        <span className="min-w-0 flex-1 truncate text-sm text-parch/85" title={dye?.name}>
                          {dye?.name ?? dyeId}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-muted">{t("zonesCount", { count: zones })}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </DnaPanel>
  );
}
