"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { GuideImageFigure } from "@/components/items/GuideImageFigure";
import { NAVIGATION } from "@/lib/constants";

// Captures du client français, cadres rouges numérotés incrustés : le texte
// des repères vit dans la légende, traduite.
export const GAME_CODE_MENU_IMAGE = "/assets/guides/mods/shareMenu.webp";
export const GAME_CODE_MENU_RATIO = "1581 / 674";
const IMPORT_IMAGE = "/assets/guides/mods/shareImport.webp";
const IMPORT_RATIO = "1738 / 940";

export const GAME_CODE_GUIDE_HREF = "/items/mods/about/share";

/**
 * Le tuto du code communautaire : du site vers le jeu, puis du jeu vers le
 * builder. Affiché dans la fenêtre d'aide des boutons et dans le guide.
 */
export function GameCodeTutorial({
  showGuideLink = true,
  showBuilderLink = false,
}: {
  showGuideLink?: boolean;
  showBuilderLink?: boolean;
}) {
  const t = useTranslations("gameCode");
  const tGuide = useTranslations("calamityGuide");
  const zoomLabel = tGuide("imageZoomHint");

  return (
    <div className="space-y-6 text-sm leading-relaxed text-parch/85">
      <p className="max-w-3xl">{t("tutorialIntro")}</p>

      <GuideImageFigure
        src={GAME_CODE_MENU_IMAGE}
        ratio={GAME_CODE_MENU_RATIO}
        caption={t("captionMenu")}
        legend={[t("legendMenu1"), t("legendMenu2"), t("legendMenu3")]}
        zoomLabel={zoomLabel}
      />

      <section>
        <h3 className="font-display text-lg text-parch">{t("toGameTitle")}</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:text-gold/80">
          <li>{t("toGameStep1")}</li>
          <li>{t("toGameStep2")}</li>
          <li>{t("toGameStep3")}</li>
          <li>{t("toGameStep4")}</li>
        </ol>
        <GuideImageFigure
          src={IMPORT_IMAGE}
          ratio={IMPORT_RATIO}
          caption={t("captionImport")}
          legend={[t("legendImport1"), t("legendImport2")]}
          zoomLabel={zoomLabel}
          className="mt-4"
        />
      </section>

      <section>
        <h3 className="font-display text-lg text-parch">{t("fromGameTitle")}</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:text-gold/80">
          <li>{t("fromGameStep1")}</li>
          <li>{t("fromGameStep2")}</li>
        </ol>
      </section>

      <p className="text-xs text-muted">{t("limits")}</p>

      {showGuideLink || showBuilderLink ? (
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
          {showBuilderLink ? (
            <Link href={NAVIGATION.builder} className="text-gold underline-offset-2 hover:text-gold-bright hover:underline">
              {t("openBuilder")} →
            </Link>
          ) : null}
          {showGuideLink ? (
            <Link href={GAME_CODE_GUIDE_HREF} className="text-gold underline-offset-2 hover:text-gold-bright hover:underline">
              {t("guideLink")} →
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
