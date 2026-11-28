// Une table de Demon Wedges a toujours huit cases, numérotées de 1 à 8 :
// 1-2 en haut à gauche, 3-4 en haut à droite, 5-6 en bas à gauche, 7-8 en bas à droite.
// Une case absente des données s'affiche vide, sinon la mise en page se décale.

export const WEDGE_SLOT_POSITIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export interface WedgeSlotLike<TItem> {
  position: number;
  item: TItem | null;
  track: number | null;
}

/** La case `position` du build, ou une case vide si le build n'en a pas. */
export function wedgeSlotAt<TItem>(slots: readonly WedgeSlotLike<TItem>[], position: number): WedgeSlotLike<TItem> {
  return slots.find((slot) => slot.position === position) ?? { position, item: null, track: null };
}
