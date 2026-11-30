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
import { GuideImageFigure } from "@/components/items/GuideImageFigure";
import { GAME_CODE_GUIDE_HREF, GAME_CODE_MENU_IMAGE, GAME_CODE_MENU_RATIO } from "@/components/game-code/GameCodeTutorial";
import {
  planGameCodeImport,
  type GameCodeImportContext,
  type GameCodeImportPlan,
  type GameCodeImportSlot,
} from "@/lib/community-builds/game-code-import";

export type GameCodeImportResult = Extract<GameCodeImportPlan, { status: "character" | "weapon" }>;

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
 * frappe : on voit ce qui sera posé avant de valider.
 */
export function GameCodeImportDialog({
  open,
  onClose,
  context,
  isWeaponListFull,
  onImport,
  onSwitchCharacter,
}: {
  open: boolean;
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
  const weaponFull = plan.status === "weapon" && isWeaponListFull(plan.weapon);
  const ready = (plan.status === "character" || plan.status === "weapon") && !weaponFull && (plan.slots.length > 0 || (plan.status === "character" && plan.center !== null));

  function close() {
    setValue("");
    onClose();
  }

  function confirm() {
    if (!ready || (plan.status !== "character" && plan.status !== "weapon")) return;
    onImport(plan);
    close();
  }

  const errorText =
    plan.status === "error"
      ? plan.error === "consonance"
        ? t("errorConsonance")
        : plan.error === "unknownTarget"
          ? t("errorUnknownTarget")
          : t("errorInvalid")
      : weaponFull
        ? t("weaponListFull")
        : null;

  return (
    <DnaDialog
      open={open}
      onClose={close}
      title={t("import")}
      size="2xl"
      footer={
        <>
          <DnaButton variant="ghost" className="px-4 py-2" onClick={close}>
            {tCommon("cancel")}
          </DnaButton>
          <DnaButton variant="gold" className="px-4 py-2" onClick={confirm} disabled={!ready}>
            {t("importConfirm")}
          </DnaButton>
        </>
      }
    >
      <div className="space-y-4">
        <p>{t("importHelp")}</p>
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
            autoFocus
          />
        </div>

        <div role="status" aria-live="polite" className="min-w-0">
          {errorText ? <p className="text-xs text-crimson-soft">{errorText}</p> : null}

          {plan.status === "otherCharacter" ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 text-xs text-parch/85">{t("otherCharacter", { name: plan.name })}</p>
              <DnaButton
                variant="ghost"
                className="px-3 py-1.5 text-xs"
                onClick={() => onSwitchCharacter(plan.characterId, plan.element)}
              >
                {t("switchCharacter", { name: plan.name })}
              </DnaButton>
            </div>
          ) : null}

          {plan.status === "character" || plan.status === "weapon" ? (
            <div className="border border-white/10 bg-black/20 p-3">
              <p className="text-xs font-medium text-parch">
                {plan.status === "weapon"
                  ? t("previewWeapon", { name: plan.weapon.name })
                  : t("previewCharacter", { name: context.characters.find((c) => c.id === context.characterId)?.name ?? "" })}
              </p>
              <PiecesPreview
                slots={plan.slots}
                center={plan.status === "character" ? plan.center : null}
                centerLabel={t("center")}
              />
              {plan.unknown > 0 ? <p className="mt-2 text-xs text-muted">{t("unknownPieces", { count: plan.unknown })}</p> : null}
              {plan.skipped > 0 ? <p className="mt-2 text-xs text-muted">{t("skippedPieces", { count: plan.skipped })}</p> : null}
              {!weaponFull ? <p className="mt-2 text-xs text-muted-2">{t("replaceNote")}</p> : null}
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
