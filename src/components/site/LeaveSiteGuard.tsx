"use client";

import { useCallback, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useConfirm } from "@/components/dna/ConfirmProvider";

/** Hôtes qui sont le site lui-même, en plus de l'origine courante (liens absolus vus en local). */
const SITE_HOSTS = new Set(["dna.ascencia.re"]);

/** L'adresse si elle sort du site, sinon `null` (lien interne, `mailto:`, `blob:`…). */
export function externalUrl(href: string): URL | null {
  try {
    const url = new URL(href, window.location.href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.host === window.location.host || SITE_HOSTS.has(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

/**
 * Demande confirmation avant d'ouvrir une adresse hors du site. Répond `true`
 * tout de suite pour une adresse interne.
 */
export function useLeaveSite() {
  const { confirm } = useConfirm();
  const t = useTranslations("leaveSite");

  return useCallback(
    async (href: string) => {
      const url = externalUrl(href);
      if (!url) return true;
      return confirm({
        title: t("title"),
        message: t("message", { host: url.hostname.replace(/^www\./, "") }),
        confirmLabel: t("confirm"),
        cancelLabel: t("cancel"),
      });
    },
    [confirm, t],
  );
}

/**
 * Avertit avant chaque lien qui quitte le site, sur toutes les pages.
 *
 * Un seul écouteur sur le document plutôt qu'un composant de lien à poser
 * partout : les liens écrits en dur, ceux du Markdown et ceux de Leaflet
 * passent aussi. Le clic du milieu (`auxclick`) est couvert, sinon il ouvrait
 * l'onglet sans rien demander.
 */
export function LeaveSiteGuard() {
  const confirmLeave = useLeaveSite();

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || (event.button !== 0 && event.button !== 1)) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute("download")) return;
      const url = externalUrl(anchor.href);
      if (!url) return;

      event.preventDefault();
      const newTab =
        event.button === 1 || anchor.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey;
      void confirmLeave(url.href).then((ok) => {
        if (!ok) return;
        // Appelé depuis le clic sur « Continuer » : le navigateur le compte
        // comme un geste de l'utilisateur et ne bloque pas l'onglet.
        if (newTab) window.open(url.href, "_blank", "noopener,noreferrer");
        else window.location.assign(url.href);
      });
    };

    document.addEventListener("click", onClick);
    document.addEventListener("auxclick", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("auxclick", onClick);
    };
  }, [confirmLeave]);

  return null;
}
