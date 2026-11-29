"use client";

import { useAtom } from "jotai";
import { listFiltersOpenAtom } from "@/lib/store";

/**
 * Ouverture du panneau de filtres d'une liste, retenue par liste
 * ("characters", "items:<categoryId>", "cosmetics:<slug>", "drafts").
 * Fermé par défaut.
 */
export function useListFiltersOpen(listKey: string): [boolean, () => void] {
  const [openByList, setOpenByList] = useAtom(listFiltersOpenAtom);
  const open = openByList[listKey] ?? false;
  const toggle = () => setOpenByList((prev) => ({ ...prev, [listKey]: !open }));
  return [open, toggle];
}
