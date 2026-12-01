"use client";

import { useMemo, useState } from "react";
import { ClipboardPaste } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DnaButton } from "@/components/dna/Button";
import { DnaDialog } from "@/components/dna/Dialog";
import { DnaField } from "@/components/dna/Field";
import type { DnaPickerItem } from "@/components/dna/ItemPicker";
import type { ElementKey } from "@/components/dna/elements";
import { cn } from "@/components/dna/cn";
import { GuideImageFigure } from "@/components/items/GuideImageFigure";
import { GAME_CODE_GUIDE_HREF, GAME_CODE_MENU_IMAGE, GAME_CODE_MENU_RATIO } from "@/components/game-code/GameCodeTutorial";
import { GAME_CODE_LENGTH } from "@/lib/community-builds/game-code";
import {
  planGameCodeImport,
  type GameCodeImportContext,
  type GameCodeImportPlan,
  type GameCodeImportSlot,
} from "@/lib/community-builds/game-code-import";

export type GameCodeImportResult = Extract<GameCodeImportPlan, { status: "character" | "weapon" | "consonance" }>;

/** Ce que la fenêtre importe, selon l'endroit d'où on l'ouvre. */
export type GameCodeImportTarget =
  | { kind: "character" }
  | { kind: "weapon"; weaponId: string; weaponName: string }
  | { kind: "consonance"; weaponName: string }
  /** Panneau Import / Export : un code de personnage, d'arme ou de consonance. */
  | { kind: "any" };

/**
 * Le verdict affiché sous le champ. Trois familles d'échec : ce n'est pas un
 * code du jeu (`format`), le code est bon mais pas pour cet endroit (`place`),
 * le format est bon mais le site ne connaît pas ce qu'il désigne (`invalid`).
 */
type Verdict =
  | { kind: "empty" }
  | { kind: "ready" }
  | { kind: "format" | "invalid" | "full"; text: string }
  | { kind: "place"; text: string; action?: { label: string; run: () => void } };

/** Les pièces lues dans le code, case par case, avant de les poser. */
function PiecesPreview({ slots, center, centerLabel }: { slots: GameCodeImportSlot[]; center?: DnaPickerItem | null; centerLabel: string }) {
  return (
    <ol className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
      {slots.map((slot) => (
        <li key={slot.position} className="flex min-w-0 items-center gap-2">
          <span className="w-4 shrink-0 text-right font-mono text-muted-2">{slot.position}</span>
          {slot.item.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={slot.item.icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
          ) : null}
          <span className="min-w-0 truncate text-parch/85" title={slot.item.name}>
            {slot.item.name}
          </span>
        </li>
      ))}
      {center ? (
        <li className="flex min-w-0 items-center gap-2 sm:col-span-2">
          <span className="shrink-0 font-caps text-[0.55rem] uppercase tracking-[0.14em] text-gold/85">{centerLabel}</span>
          {center.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={center.icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
          ) : null}
          <span className="min-w-0 truncate text-parch/85" title={center.name}>
            {center.name}
          </span>
        </li>
      ) : null}
    </ol>
  );
}

/**
 * Fenêtre « Importer un code du jeu » du builder. Le code est relu à chaque
 * frappe, et le joueur voit avant de valider ce qui sera posé, ou pourquoi ça
 * ne peut pas l'être.
 */
export function GameCodeImportDialog({
  target,
  onClose,
  context,
  isWeaponListFull,
  onImport,
  onSwitchCharacter,
}: {
  /** `null` : fenêtre fermée. */
  target: GameCodeImportTarget | null;
  onClose: () => void;
  context: GameCodeImportContext;
  /** Vrai si l'arme n'est pas dans le build et que sa liste (mêlée ou distance) est pleine. */
  isWeaponListFull: (weapon: DnaPickerItem) => boolean;
  onImport: (result: GameCodeImportResult) => void;
  onSwitchCharacter: (characterId: string, element: ElementKey | null) => void;
}) {
  const t = useTranslations("gameCode");
  const tCommon = useTranslations("common");
  const tGuide = useTranslations("calamityGuide");
  const [value, setValue] = useState("");
  const plan = useMemo(() => planGameCodeImport(value, context), [value, context]);
  const characterName = context.characters.find((c) => c.id === context.characterId)?.name ?? "";

  function close() {
    setValue("");
    onClose();
  }

  function importAndClose(result: GameCodeImportResult) {
    onImport(result);
    close();
  }

  const verdict = ((): Verdict => {
    if (!target) return { kind: "empty" };
    switch (plan.status) {
      case "empty":
        return { kind: "empty" };
      case "error": {
        const error = plan.error;
        if (error.reason === "dye") return { kind: "place", text: t("errorDye") };
        if (error.reason === "prefix") return { kind: "format", text: t("errorPrefix", { letter: error.letter }) };
        if (error.reason === "characters") return { kind: "format", text: t("errorCharacters", { characters: error.characters }) };
        if (error.reason === "length") {
          return {
            kind: "format",
            text: t("errorLength", { length: error.length, kind: error.kind, expected: GAME_CODE_LENGTH[error.kind] }),
          };
        }
        return { kind: "empty" };
      }
      case "unknownTarget":
        return { kind: "invalid", text: t("errorUnknownTarget", { kind: plan.kind, id: plan.targetId }) };
      case "noConsonance":
        return { kind: "place", text: t("noConsonance", { name: characterName }) };
      case "otherCharacter":
        return {
          kind: "place",
          text: t("otherCharacter", { name: plan.name }),
          action: { label: t("switchCharacter", { name: plan.name }), run: () => onSwitchCharacter(plan.characterId, plan.element) },
        };
    }

    if (plan.slots.length === 0 && !(plan.status === "character" && plan.center)) {
      return { kind: "invalid", text: t("errorNoPieces") };
    }

    if (plan.status === "weapon") {
      const full = isWeaponListFull(plan.weapon);
      const elsewhere = {
        label: t("importOn", { name: plan.weapon.name }),
        run: () => importAndClose(plan),
      };
      if (target.kind === "character") {
        return full
          ? { kind: "full", text: `${t("placeWeaponInCharacter", { weapon: plan.weapon.name })} ${t("weaponListFull")}` }
          : { kind: "place", text: t("placeWeaponInCharacter", { weapon: plan.weapon.name }), action: elsewhere };
      }
      if (target.kind === "consonance" || (target.kind === "weapon" && target.weaponId !== plan.weapon.id)) {
        return full
          ? { kind: "full", text: `${t("placeOtherWeapon", { other: plan.weapon.name, weapon: target.weaponName })} ${t("weaponListFull")}` }
          : { kind: "place", text: t("placeOtherWeapon", { other: plan.weapon.name, weapon: target.weaponName }), action: elsewhere };
      }
      return full ? { kind: "full", text: t("weaponListFull") } : { kind: "ready" };
    }

    // Une consonance n'a pas d'autre place possible que celle du personnage ouvert.
    if (plan.status === "consonance") {
      if (target.kind === "consonance" || target.kind === "any") return { kind: "ready" };
      return {
        kind: "place",
        text: t("placeConsonance", {
          target: target.kind,
          weapon: target.kind === "weapon" ? target.weaponName : "",
          consonance: plan.weapon.name,
        }),
        action: { label: t("importOn", { name: plan.weapon.name }), run: () => importAndClose(plan) },
      };
    }

    if (target.kind === "weapon" || target.kind === "consonance") {
      return {
        kind: "place",
        text: t("placeCharacterInWeapon", { name: characterName, weapon: target.weaponName }),
        action: { label: t("importOn", { name: characterName }), run: () => importAndClose(plan) },
      };
    }
    return { kind: "ready" };
  })();

  const preview = plan.status === "character" || plan.status === "weapon" || plan.status === "consonance" ? plan : null;
  const ready = verdict.kind === "ready" && preview !== null;
  const verdictTitle: Record<Exclude<Verdict["kind"], "empty" | "ready">, string> = {
    format: t("titleFormat"),
    invalid: t("titleInvalid"),
    place: t("titlePlace"),
    full: t("titleFull"),
  };

  const targetLabel = !target
    ? ""
    : target.kind === "character"
      ? t("targetCharacter", { name: characterName })
      : target.kind === "weapon"
        ? t("targetWeapon", { weapon: target.weaponName })
        : target.kind === "consonance"
          ? t("targetConsonance", { weapon: target.weaponName })
          : t("targetAny");

  return (
    <DnaDialog
      open={target !== null}
      onClose={close}
      title={t("import")}
      size="2xl"
      footer={
        <>
          <DnaButton variant="ghost" className="px-4 py-2" onClick={close}>
            {tCommon("cancel")}
          </DnaButton>
          <DnaButton
            variant="gold"
            className="px-4 py-2"
            onClick={() => (ready && preview ? importAndClose(preview) : undefined)}
            disabled={!ready}
          >
            {t("importConfirm")}
          </DnaButton>
        </>
      }
    >
      <div className="space-y-4">
        <p>
          <span className="block font-medium text-parch">{targetLabel}</span>
          <span className="mt-1 block">{t("importHelp")}</span>
        </p>
        <GuideImageFigure
          src={GAME_CODE_MENU_IMAGE}
          ratio={GAME_CODE_MENU_RATIO}
          caption={t("fromGameStep1")}
          legend={[t("legendMenu1"), t("legendMenu2"), t("legendMenu3")]}
          zoomLabel={tGuide("imageZoomHint")}
        />

        <div>
          <label htmlFor="game-code-input" className="block font-caps text-[0.6rem] uppercase tracking-[0.16em] text-muted">
            {t("inputLabel")}
          </label>
          <DnaField
            id="game-code-input"
            icon={<ClipboardPaste className="h-4 w-4" aria-hidden />}
            wrapClassName="mt-1.5 w-full max-w-[32rem]"
            className="font-mono! text-xs! uppercase sm:text-sm!"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="C035Z142U17BI13OX…"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={verdict.kind === "format" || verdict.kind === "invalid" || undefined}
            autoFocus
          />
        </div>

        <div role="status" aria-live="polite" className="min-w-0 space-y-3">
          {verdict.kind !== "empty" && verdict.kind !== "ready" ? (
            <div
              className={cn(
                "border px-3 py-2.5",
                verdict.kind === "place" || verdict.kind === "full"
                  ? "border-gold/40 bg-gold/[0.06]"
                  : "border-crimson-bright/45 bg-crimson/[0.08]",
              )}
            >
              <p
                className={cn(
                  "font-caps text-[0.6rem] uppercase tracking-[0.16em]",
                  verdict.kind === "place" || verdict.kind === "full" ? "text-gold" : "text-crimson-soft",
                )}
              >
                {verdictTitle[verdict.kind]}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-parch/90">{verdict.text}</p>
              {verdict.kind === "place" && verdict.action ? (
                <DnaButton variant="ghost" size="sm" className="mt-2.5" onClick={verdict.action.run}>
                  {verdict.action.label}
                </DnaButton>
              ) : null}
            </div>
          ) : null}

          {preview && preview.slots.length + (preview.status === "character" && preview.center ? 1 : 0) > 0 ? (
            <div className="border border-white/10 bg-black/20 p-3">
              <p className="text-xs font-medium text-parch">
                {preview.status === "weapon"
                  ? t("previewWeapon", { name: preview.weapon.name })
                  : preview.status === "consonance"
                    ? t("previewConsonance", { name: preview.weapon.name })
                    : t("previewCharacter", { name: characterName })}
              </p>
              <PiecesPreview
                slots={preview.slots}
                center={preview.status === "character" ? preview.center : null}
                centerLabel={t("center")}
              />
              {preview.unknown > 0 ? <p className="mt-2 text-xs text-muted">{t("unknownPieces", { count: preview.unknown })}</p> : null}
              {preview.skipped > 0 ? <p className="mt-2 text-xs text-muted">{t("skippedPieces", { count: preview.skipped })}</p> : null}
              {ready ? <p className="mt-2 text-xs text-muted-2">{t("replaceNote")}</p> : null}
            </div>
          ) : null}
        </div>

        <p className="text-xs text-muted">
          {t("limits")}{" "}
          <Link href={GAME_CODE_GUIDE_HREF} className="text-gold underline-offset-2 hover:underline">
            {t("guideLink")}
          </Link>
        </p>
      </div>
    </DnaDialog>
  );
}
