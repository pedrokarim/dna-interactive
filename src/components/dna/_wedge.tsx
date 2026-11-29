"use client";
import { useState } from "react";
import { cn } from "./cn";
import { ELEMENTS } from "./elements";
import type { DnaPickerItem } from "./ItemPicker";
import { DnaRarityHalo } from "./RarityHalo";

/**
 * Briques internes des éditeurs en « pétales » qui imitent le jeu (Demon Wedges,
 * arme de consonance) : cases en parallélogrammes penchées vers le centre, et
 * échange de deux cases par glisser-déposer. Pas exporté dans le barrel.
 */

/**
 * Icône d'un Track-Shift Module posé sur la case (cinquième symbole des icônes de
 * pistes). Chemin recopié exprès : le design system ne dépend pas de
 * `lib/characters/builds`, où il est défini.
 */
const TRACK_SHIFT_ICON = "/assets/ui/tracks/track-shift.png";

export type WedgeSlotData = {
  position: number;
  item: DnaPickerItem | null;
  track?: number | null;
};

export type WedgeScale = "xl" | "lg" | "md" | "sm";

export const CLIP_LEFT = "polygon(20% 0%, 100% 0%, 80% 100%, 0% 100%)";
export const CLIP_RIGHT = "polygon(0% 0%, 80% 0%, 100% 100%, 20% 100%)";

export const WEDGE_DIMS: Record<WedgeScale, {
  slotH: number; slotW: number; centerH: number;
  gapSlots: string; gapRows: string; gapCols: string;
}> = {
  xl: { slotH: 124, slotW: 94, centerH: 116, gapSlots: "gap-3", gapRows: "gap-4", gapCols: "gap-5" },
  lg: { slotH: 108, slotW: 82, centerH: 100, gapSlots: "gap-2", gapRows: "gap-3", gapCols: "gap-4" },
  md: { slotH: 88, slotW: 66, centerH: 84, gapSlots: "gap-1.5", gapRows: "gap-2.5", gapCols: "gap-3" },
  sm: { slotH: 72, slotW: 56, centerH: 72, gapSlots: "gap-1.5", gapRows: "gap-2", gapCols: "gap-3" },
};

export function hexToRgb(hex: string): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/**
 * État du drag entre les cases. `swap` échange item et track entre deux positions
 * et passe la nouvelle liste à onChange.
 */
export function useWedgeSwap(slots: WedgeSlotData[], onChange?: (slots: WedgeSlotData[]) => void) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const at = (pos: number): WedgeSlotData =>
    slots.find((s) => s.position === pos) ?? { position: pos, item: null, track: null };

  function swap(from: number, to: number) {
    if (from === to) return;
    const a = at(from);
    const b = at(to);
    const next = slots
      .filter((s) => s.position !== from && s.position !== to)
      .concat({ ...a, position: to }, { ...b, position: from })
      .sort((x, y) => x.position - y.position);
    onChange?.(next);
  }

  function reset() {
    setDragFrom(null);
    setDragOver(null);
  }

  return { at, dragFrom, dragOver, setDragFrom, setDragOver, swap, reset };
}

/** Une pièce peut porter un Track-Shift seulement si sa polarité est réelle (1 à 4). */
export function canTrackShift(item: DnaPickerItem | null | undefined): boolean {
  const polarity = item?.polarity ?? null;
  return polarity != null && polarity >= 1 && polarity <= 4;
}

/**
 * Pastille du Track-Shift Module, partagée par les 8 cases et le centre (le slot
 * 09 de l'armurerie s'ajuste comme les autres). Avec `onToggle` : bouton qui pose
 * ou retire le module. Sans : simple témoin, affiché seulement si un module est
 * posé. La position (`absolute` + coin) vient de `className`.
 */
export function TrackShiftToggle({
  active,
  onToggle,
  label,
  className,
}: {
  active: boolean;
  onToggle?: () => void;
  label: string;
  className?: string;
}) {
  if (!onToggle) {
    return active ? (
      <span className={cn("absolute z-10 flex h-4 w-4 items-center justify-center rounded border border-gold/70 bg-black/70", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={TRACK_SHIFT_ICON} alt="" width={12} height={12} className="h-3 w-3 object-contain" />
      </span>
    ) : null;
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn(
        "absolute z-10 flex h-4 w-4 items-center justify-center rounded border text-[0.55rem] leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
        active ? "border-gold/70 bg-black/70" : "border-white/25 bg-black/50 hover:border-gold/50",
        className,
      )}
    >
      {/* Posé : icône nette. Pas posé : la même, estompée, pour inviter à cliquer. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={TRACK_SHIFT_ICON} alt="" width={12} height={12} className={cn("h-3 w-3 object-contain", active ? "opacity-100" : "opacity-40")} />
    </button>
  );
}

/** Une case en parallélogramme (drag + clic). Le centre est géré à part. */
export function WedgeSlotCell({
  slot,
  side,
  rgb,
  dims,
  readOnly,
  isDragging,
  isOver,
  kindLabel = "Demon Wedge",
  onPick,
  onToggleTrack,
  trackLabel,
  onDragStart,
  onDragEnter,
  onDrop,
  onDragEnd,
}: {
  slot: WedgeSlotData;
  side: "left" | "right";
  rgb: string;
  dims: typeof WEDGE_DIMS[WedgeScale];
  readOnly: boolean;
  isDragging: boolean;
  isOver: boolean;
  kindLabel?: string;
  onPick: () => void;
  /** Active ou retire le Track-Shift de la case. Absent : pas de bouton (lecture seule). */
  onToggleTrack?: () => void;
  trackLabel?: string;
  onDragStart: () => void;
  onDragEnter: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}) {
  const clip = side === "left" ? CLIP_LEFT : CLIP_RIGHT;
  const cornerSide = side === "left" ? "right-1" : "left-1";
  const icon = slot.item?.icon;
  const draggable = !readOnly && Boolean(slot.item);

  // Un Track-Shift ne va que sur une pièce à polarité réelle (1 à 4) : les pièces
  // universelles n'ont pas de piste à ajuster.
  const canShift = Boolean(onToggleTrack && canTrackShift(slot.item));
  const badgeSide = side === "left" ? "left-1" : "right-1";

  return (
    // La case, puis le nom de la pièce : 828 mods sur 829 partagent leur icône,
    // sans le nom on ne sait pas laquelle est posée.
    <div className="flex shrink-0 flex-col items-center gap-1" style={{ width: dims.slotW }}>
    <div className="relative" style={{ height: dims.slotH, width: dims.slotW }}>
    <button
      type="button"
      draggable={draggable}
      onClick={readOnly ? undefined : onPick}
      onDragStart={draggable ? onDragStart : undefined}
      onDragEnter={readOnly ? undefined : onDragEnter}
      onDragOver={readOnly ? undefined : (e) => e.preventDefault()}
      onDrop={readOnly ? undefined : (e) => { e.preventDefault(); onDrop(); }}
      onDragEnd={onDragEnd}
      aria-label={slot.item ? `${kindLabel} ${slot.position} : ${slot.item.name}` : `Emplacement ${slot.position} vide`}
      className={cn(
        "relative shrink-0 transition-[opacity,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
        draggable ? "cursor-grab active:cursor-grabbing" : readOnly ? "cursor-default" : "cursor-pointer",
        isDragging && "opacity-40",
        isOver && "scale-105",
      )}
      style={{
        height: dims.slotH,
        width: dims.slotW,
        clipPath: clip,
        background: isOver
          ? `linear-gradient(135deg, rgba(${rgb}, 0.6) 0%, rgba(8, 14, 30, 0.9) 100%)`
          : `linear-gradient(135deg, rgba(${rgb}, 0.35) 0%, rgba(8, 14, 30, 0.9) 100%)`,
        border: isOver ? "1.5px solid #e3cd95" : "1.5px solid rgba(255, 255, 255, 0.5)",
      }}
    >
      <span className="absolute inset-0 flex items-center justify-center">
        {icon ? <DnaRarityHalo rarity={slot.item?.rarity} className="aspect-square w-[88%]" /> : null}
        {icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={icon} alt="" width={64} height={64} className="relative h-[70%] w-[70%] object-contain drop-shadow-md" draggable={false} />
        ) : (
          <span className="text-xs text-parch/40">＋</span>
        )}
      </span>
      {slot.item?.element && (
        <span
          aria-hidden
          className={cn("absolute top-1 h-2 w-2 rounded-full", cornerSide)}
          style={{ backgroundColor: ELEMENTS[slot.item.element].hex }}
        />
      )}
    </button>
      <TrackShiftToggle
        active={slot.track != null}
        onToggle={canShift ? onToggleTrack : undefined}
        label={trackLabel ?? `Track-Shift ${slot.position}`}
        className={cn("bottom-0.5", badgeSide)}
      />

    </div>
      <p
        className="w-full truncate text-center text-[0.62rem] leading-tight text-parch/85"
        title={slot.item?.name ?? undefined}
      >
        {slot.item?.name ?? " "}
      </p>
    </div>
  );
}
