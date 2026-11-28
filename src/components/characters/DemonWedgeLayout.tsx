"use client";

// Table de Demon Wedges en lecture : huit parallélogrammes autour du centre.
// Sert aux fiches perso, aux builds d'arme et à Storybook ; n'importe aucune
// donnée du jeu, seulement les chemins d'icônes de `build-assets`.

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import CursorTooltip from "@/components/CursorTooltip";
import { BuildLocalizedText } from "@/components/characters/BuildLocalizedText";
import type { BuildDemonWedgeSlot, ResolvedItemRef } from "@/lib/characters/builds";
import {
  ARMORY_DEFAULT_ICON,
  ARMORY_MOD_GLOW,
  getArmoryCircle,
  getTrackIcon,
  TRACK_SHIFT_ICON,
} from "@/lib/characters/build-assets";
import { wedgeSlotAt } from "@/lib/characters/wedge-slots";
import { rarityAttr, toRarityLevel } from "@/components/dna/rarity";

const ELEMENT_BORDER_COLORS: Record<string, string> = {
  Thunder: "border-electro/70 shadow-electro/20",
  Water: "border-hydro/70 shadow-hydro/20",
  Wind: "border-anemo/70 shadow-anemo/20",
  Fire: "border-pyro/70 shadow-pyro/20",
  Light: "border-lumino/70 shadow-lumino/20",
  Dark: "border-umbro/70 shadow-umbro/20",
};

const ELEMENT_GLOW_COLORS: Record<string, string> = {
  Thunder: "from-electro/15 to-electro/30",
  Water: "from-hydro/15 to-hydro/30",
  Wind: "from-anemo/15 to-anemo/30",
  Fire: "from-pyro/15 to-pyro/30",
  Light: "from-lumino/15 to-lumino/30",
  Dark: "from-umbro/15 to-umbro/30",
};

export const CLIP_LEFT = "polygon(15% 0%, 100% 0%, 85% 100%, 0% 100%)";
export const CLIP_RIGHT = "polygon(0% 0%, 85% 0%, 100% 100%, 15% 100%)";

function DemonWedgeSlotCard({
  slot,
  elementKey,
  side,
  showTrackAdjust = false,
}: {
  slot: BuildDemonWedgeSlot;
  elementKey: string;
  side: "left" | "right";
  showTrackAdjust?: boolean;
}) {
  const td = useTranslations('characterDetail');
  const icon = slot.item?.icon ?? ARMORY_DEFAULT_ICON;
  const name = slot.item?.name ?? td('demonWedgeEmpty');
  const href = slot.item?.href;
  const borderColor = ELEMENT_BORDER_COLORS[elementKey] ?? ELEMENT_BORDER_COLORS.Water;
  const glowColor = ELEMENT_GLOW_COLORS[elementKey] ?? ELEMENT_GLOW_COLORS.Water;
  const clip = side === "left" ? CLIP_LEFT : CLIP_RIGHT;
  const polarityIconSrc = getTrackIcon(slot.item?.polarity ?? null);
  // Badge d'ajustement : l'icône du module posé, pas la polarité (cf. builds.ts).
  const trackAdjustIconSrc = slot.track !== null ? TRACK_SHIFT_ICON : null;
  const topSide = side === "left" ? "right-1.5" : "left-1.5";
  const bottomSide = side === "left" ? "left-1.5" : "right-1.5";

  // La case garde la couleur de l'élément ; la rareté se lit dans la lueur
  // autour (violet 4★, or 5★), posée sur un conteneur pour suivre la découpe.
  const card = (
    <div data-rarity={rarityAttr(toRarityLevel(slot.item?.rarity))} className="dna-rarity-glow">
      <div
        className={`relative h-36 w-[6.5rem] border-2 shadow-lg sm:h-44 sm:w-32 ${borderColor}`}
        style={{
          clipPath: clip,
          background: "linear-gradient(135deg, rgba(15,23,42,0.9), rgba(30,41,59,0.95))",
        }}
      >
        <div
          className={`absolute inset-0 bg-gradient-to-b ${glowColor}`}
          style={{ clipPath: clip }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <img loading="lazy" decoding="async"
            src={icon}
            alt={name}
            width={64}
            height={64}
            className="h-16 w-16 object-contain drop-shadow-lg sm:h-20 sm:w-20"
          />
        </div>
        {polarityIconSrc && (
          <img loading="lazy" decoding="async"
            src={polarityIconSrc}
            alt=""
            width={20}
            height={20}
            className={`absolute top-1.5 h-5 w-5 object-contain opacity-80 sm:h-6 sm:w-6 ${topSide}`}
          />
        )}
        {showTrackAdjust && slot.track !== null && (
          <div className={`absolute bottom-2 flex h-6 w-6 items-center justify-center rounded border border-gold/50 bg-panel/90 sm:h-7 sm:w-7 ${bottomSide}`}>
            {trackAdjustIconSrc ? (
              <img loading="lazy" decoding="async" src={trackAdjustIconSrc} alt="" width={16} height={16} className="h-4 w-4 object-contain sm:h-5 sm:w-5" />
            ) : (
              <span className="text-xs text-crimson-bright">✖</span>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // Infobulle en portail dans le body : en `absolute`, les conteneurs
  // `overflow-hidden` la coupaient au bord du panneau (fiche d'arme).
  const tooltip = slot.item ? (
    <>
      <p className="font-medium text-parch">{name}</p>
      <div className="mt-1.5 flex flex-wrap gap-1 text-[11px]">
        <span className="rounded-sm border border-white/10 px-2 py-0.5 text-parch">
          #{slot.item.modId}
        </span>
        {slot.item.rarity !== null && (
          <span className="rounded-sm border border-gold/40 bg-gold/10 px-2 py-0.5 text-gold">
            {slot.item.rarity}★
          </span>
        )}
        {slot.item.element && (
          <span className="rounded-sm border border-white/10 px-2 py-0.5 text-parch">
            {slot.item.element}
          </span>
        )}
      </div>
      {slot.item.description && (
        <p className="mt-2 text-xs leading-relaxed text-muted">{slot.item.description}</p>
      )}
    </>
  ) : null;

  const trigger = href ? (
    <Link href={href} className="block transition-transform duration-150 hover:scale-105">
      {card}
    </Link>
  ) : (
    card
  );

  return (
    <div className="relative flex flex-col items-center gap-1.5">
      {tooltip ? (
        <CursorTooltip as="block" width={256} content={tooltip}>
          {trigger}
        </CursorTooltip>
      ) : (
        trigger
      )}
      <p className="max-w-[8rem] truncate text-center text-xs text-parch/85">{name}</p>
    </div>
  );
}

function DemonWedgeCenterSlot({
  centerItem,
  centerTrack = null,
  affinity,
  elementKey,
  lang,
  showTrackAdjust = false,
}: {
  centerItem: ResolvedItemRef | null;
  /** Piste du centre : le slot 09 s'ajuste comme les huit autres. */
  centerTrack?: number | null;
  affinity: Record<string, string>;
  elementKey: string;
  lang: string;
  showTrackAdjust?: boolean;
}) {
  const circleSrc = getArmoryCircle(elementKey);
  const icon = centerItem?.icon ?? ARMORY_DEFAULT_ICON;
  const name = centerItem?.name ?? null;
  const href = centerItem?.href;

  const circle = (
    <div className="relative h-28 w-28 sm:h-32 sm:w-32" data-rarity={rarityAttr(toRarityLevel(centerItem?.rarity))}>
      <div aria-hidden="true" className="dna-rarity-halo absolute -inset-3 rounded-full" />
      <img loading="lazy" decoding="async" src={circleSrc} alt="" width={128} height={128} className="absolute inset-0 h-full w-full object-contain opacity-60" />
      <img loading="lazy" decoding="async" src={ARMORY_MOD_GLOW} alt="" width={128} height={128} className="absolute inset-0 h-full w-full object-contain opacity-30" />
      <img loading="lazy" decoding="async" src={icon} alt={name ?? ""} width={96} height={96} className="absolute inset-[12%] h-[76%] w-[76%] object-contain drop-shadow-lg" />
      {showTrackAdjust && centerTrack !== null ? (
        <span className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded border border-gold/70 bg-black/70 sm:h-6 sm:w-6">
          <img loading="lazy" decoding="async" src={TRACK_SHIFT_ICON} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain sm:h-4 sm:w-4" />
        </span>
      ) : null}
    </div>
  );

  const centerTooltip = centerItem ? (
    <>
      <p className="font-medium text-parch">{name}</p>
      <div className="mt-1.5 flex flex-wrap gap-1 text-[11px]">
        <span className="rounded-sm border border-white/10 px-2 py-0.5 text-parch">
          #{centerItem.modId}
        </span>
        {centerItem.rarity !== null && (
          <span className="rounded-sm border border-gold/40 bg-gold/10 px-2 py-0.5 text-gold">
            {centerItem.rarity}★
          </span>
        )}
      </div>
      {centerItem.description && (
        <p className="mt-2 text-xs leading-relaxed text-muted">{centerItem.description}</p>
      )}
    </>
  ) : null;

  const centerTrigger = href ? (
    <Link href={href} className="block transition-transform duration-150 hover:scale-105">
      {circle}
    </Link>
  ) : (
    circle
  );

  return (
    <div className="relative flex flex-col items-center gap-2 px-2">
      {centerTooltip ? (
        <CursorTooltip as="block" width={256} content={centerTooltip}>
          {centerTrigger}
        </CursorTooltip>
      ) : (
        centerTrigger
      )}
      <p className="max-w-[8rem] text-center text-xs font-medium text-parch/85">
        {name ?? <BuildLocalizedText texts={affinity} lang={lang} />}
      </p>
    </div>
  );
}

export function DemonWedgeLayout({
  slots,
  centerItem,
  centerTrack = null,
  affinity,
  elementKey,
  lang,
  showTrackAdjust = false,
}: {
  slots: BuildDemonWedgeSlot[];
  centerItem: ResolvedItemRef | null;
  centerTrack?: number | null;
  affinity: Record<string, string>;
  elementKey: string;
  lang: string;
  showTrackAdjust?: boolean;
}) {
  // Les huit cases sont toujours dessinées : un build à 5 pièces laisse 6-8 vides
  // au lieu de décaler les colonnes.
  const at = (position: number): BuildDemonWedgeSlot => wedgeSlotAt(slots, position);
  const topLeft = [at(1), at(2)];
  const topRight = [at(3), at(4)];
  const bottomLeft = [at(5), at(6)];
  const bottomRight = [at(7), at(8)];
  const card = (slot: BuildDemonWedgeSlot, side: "left" | "right") => (
    <DemonWedgeSlotCard key={slot.position} slot={slot} elementKey={elementKey} side={side} showTrackAdjust={showTrackAdjust} />
  );
  const center = (
    <DemonWedgeCenterSlot centerItem={centerItem} centerTrack={centerTrack} affinity={affinity} elementKey={elementKey} lang={lang} showTrackAdjust={showTrackAdjust} />
  );

  return (
    <div className="flex flex-col items-center gap-3 md:gap-6">
      {/* Desktop */}
      <div className="hidden w-full max-w-4xl items-center justify-center gap-6 md:flex">
        {/* Colonne gauche : parallélogrammes penchés à droite */}
        <div className="flex flex-col items-center gap-4">
          <div className="flex gap-2">{topLeft.map((s) => card(s, "left"))}</div>
          <div className="flex gap-2">{bottomLeft.map((s) => card(s, "left"))}</div>
        </div>

        {/* Centre : le Demon Wedge dans un cercle */}
        {center}

        {/* Colonne droite, en miroir : penchés à gauche */}
        <div className="flex flex-col items-center gap-4">
          <div className="flex gap-2">{topRight.map((s) => card(s, "right"))}</div>
          <div className="flex gap-2">{bottomRight.map((s) => card(s, "right"))}</div>
        </div>
      </div>

      {/* Mobile : même découpage haut/bas que le desktop. Deux rangées en haut
          (topLeft[i] penché à droite avec topRight[i] penché à gauche), le
          centre au milieu, deux rangées en bas (bottomLeft[i] avec bottomRight[i]). */}
      <div className="flex w-full flex-col items-center gap-3 md:hidden">
        <div className="grid grid-cols-2 place-items-center gap-3">
          {[0, 1].map((i) => (
            <Fragment key={`mobile-top-${i}`}>
              {card(topLeft[i], "left")}
              {card(topRight[i], "right")}
            </Fragment>
          ))}
        </div>

        {center}

        <div className="grid grid-cols-2 place-items-center gap-3">
          {[0, 1].map((i) => (
            <Fragment key={`mobile-bottom-${i}`}>
              {card(bottomLeft[i], "left")}
              {card(bottomRight[i], "right")}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
