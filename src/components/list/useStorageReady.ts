"use client";

import { useEffect, useState } from "react";

/**
 * Faux au premier rendu, vrai dès le suivant.
 *
 * Au premier rendu, un `atomWithStorage` renvoie encore sa valeur par défaut :
 * il ne lit le localStorage qu'au montage. Un effet qui réécrit les filtres
 * enregistrés à partir de ce rendu-là écrase donc les vrais par les défauts
 * (les filtres des personnages ne survivaient pas à un rechargement). On
 * attend ce drapeau avant d'écrire.
 */
export function useStorageReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Le rendu de plus est voulu : c'est celui où l'atome a lu le stockage.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
  }, []);
  return ready;
}
