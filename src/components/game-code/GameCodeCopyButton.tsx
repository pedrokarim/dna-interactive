"use client";

import { useState } from "react";
import { CircleHelp, ClipboardCopy } from "lucide-react";
import { useTranslations } from "next-intl";
import { DnaButton } from "@/components/dna/Button";
import { DnaDialog } from "@/components/dna/Dialog";
import { cn } from "@/components/dna/cn";
import { GameCodeTutorial } from "@/components/game-code/GameCodeTutorial";
import { captureAnalytics } from "@/lib/analytics";

/** Fenêtre du tuto, ouverte depuis le bouton de copie ou l'import du builder. */
export function GameCodeTutorialDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("gameCode");
  return (
    <DnaDialog open={open} onClose={onClose} title={t("tutorialTitle")} size="3xl">
      <GameCodeTutorial />
    </DnaDialog>
  );
}

/** Le bouton d'aide « ? » qui ouvre le tuto. */
export function GameCodeHelpButton({ className }: { className?: string }) {
  const t = useTranslations("gameCode");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={t("howTo")}
        aria-label={t("howTo")}
        className={cn(
          "grid h-[1.875rem] w-[1.875rem] shrink-0 place-items-center rounded-md border border-white/15 text-muted transition-colors hover:border-gold/45 hover:text-gold-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
          className,
        )}
      >
        <CircleHelp className="h-4 w-4" aria-hidden />
      </button>
      <GameCodeTutorialDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/**
 * Copie le code d'un build au format du jeu (« Importer un ensemble »), avec
 * le tuto à côté. Ne s'affiche pas sans code (build vide).
 */
export function GameCodeCopyButton({
  code,
  source,
  align = "end",
  className,
}: {
  code: string | null;
  /** Côté où se cale le bouton et son message : à droite dans un en-tête, à gauche dans un panneau. */
  align?: "start" | "end";
  /** Où le bouton est posé, pour l'analytique. */
  source: string;
  className?: string;
}) {
  const t = useTranslations("gameCode");
  // Lié au code copié : passer à un autre build efface le message.
  const [result, setResult] = useState<{ code: string; ok: boolean } | null>(null);

  if (!code) return null;

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setResult({ code, ok: true });
    } catch {
      setResult({ code, ok: false });
    }
    captureAnalytics("game_code_copied", { source, kind: code.startsWith("C") ? "character" : code.startsWith("U") ? "consonance" : "weapon" });
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", align === "end" ? "items-end" : "items-start", className)}>
      <div className="flex items-center gap-1.5">
        <DnaButton
          variant="gold"
          size="sm"
          icon={<ClipboardCopy className="h-3.5 w-3.5" aria-hidden />}
          onClick={copy}
        >
          {t("copy")}
        </DnaButton>
        <GameCodeHelpButton />
      </div>
      {result?.code === code ? (
        <p role="status" className={cn("max-w-xs text-[0.7rem] leading-snug text-muted", align === "end" && "text-right")}>
          <span className={result.ok ? "text-gold" : "text-crimson-soft"}>
            {result.ok ? t("copied") : t("copyFailed")}
          </span>
          <span className="mt-1 block select-all break-all font-mono text-parch/80">{code}</span>
        </p>
      ) : null}
    </div>
  );
}
