import { cn } from "@/components/dna/cn";
import { GuideImageZoom } from "@/components/items/GuideImageZoom";

type GuideImageFigureProps = {
  src: string;
  /** Légende sous l'image, et texte alternatif. */
  caption: string;
  /** Repères numérotés incrustés dans l'image, dans l'ordre des cadres rouges. */
  legend?: string[];
  ratio?: string;
  zoomLabel: string;
  className?: string;
};

/**
 * Capture du guide, agrandissable, avec sa légende et ses repères numérotés.
 * Sans hook : sert aux pages serveur du guide comme aux fenêtres côté client.
 */
export function GuideImageFigure({ src, caption, legend, ratio = "16 / 9", zoomLabel, className }: GuideImageFigureProps) {
  return (
    <figure className={cn("min-w-0", className)}>
      <div className="relative w-full overflow-hidden border border-white/10 bg-ink/40" style={{ aspectRatio: ratio }}>
        <GuideImageZoom src={src} alt={caption} zoomLabel={zoomLabel} />
      </div>
      <figcaption className="mt-2 text-xs leading-relaxed text-muted">
        {caption}
        {legend && legend.length > 0 ? (
          <ol className="mt-2 space-y-1">
            {legend.map((entry, index) => (
              <li key={entry} className="flex items-start gap-2">
                <span className="mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full bg-crimson-bright/85 font-mono text-[0.6rem] leading-none text-white">
                  {index + 1}
                </span>
                <span className="text-parch/75">{entry}</span>
              </li>
            ))}
          </ol>
        ) : null}
      </figcaption>
    </figure>
  );
}
