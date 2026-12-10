"use client";

import { toIntlLocale } from "@/lib/intl-locale";
import { Fragment, useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DnaPanel } from "@/components/dna/Panel";
import { typeConfig } from "@/lib/changelogConfig";
import type { ChangelogPublicEntry } from "@/lib/changelog/types";
import {
  commitUrl,
  fileUrl,
  hasChangelogLinks,
  shortSha,
  sourceLabel,
  type ChangelogLinks,
} from "@/lib/changelog/links";

const LINK_CLASS = "text-gold underline-offset-2 transition-colors hover:text-gold-bright hover:underline";

/**
 * Bas d'entrée : les sources de ce qu'elle dit du jeu, puis les commits et les
 * fichiers du dépôt public. Les fichiers pointent sur le premier commit de la
 * liste, pour rester lisibles même déplacés depuis.
 */
function ChangelogEntryLinks({ links }: { links: ChangelogLinks }) {
  const t = useTranslations("changelog.links");
  const rows: { key: string; label: string; content: ReactNode }[] = [];

  if (links.sources.length > 0) {
    rows.push({
      key: "sources",
      label: t("sources"),
      content: links.sources.map((source) => (
        <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          {sourceLabel(source)}
        </a>
      )),
    });
  }
  if (links.commits.length > 0) {
    rows.push({
      key: "commits",
      label: t("commits"),
      content: links.commits.map((sha) => (
        <a
          key={sha}
          href={commitUrl(sha)}
          target="_blank"
          rel="noopener noreferrer"
          title={sha}
          className={`font-mono text-[0.76rem] ${LINK_CLASS}`}
        >
          {shortSha(sha)}
        </a>
      )),
    });
  }
  if (links.files.length > 0) {
    rows.push({
      key: "files",
      label: t("files"),
      content: links.files.map((path) => (
        <a
          key={path}
          href={fileUrl(path, links.commits[0])}
          target="_blank"
          rel="noopener noreferrer"
          className={`font-mono text-[0.74rem] [overflow-wrap:anywhere] ${LINK_CLASS}`}
        >
          {/* Coupure de préférence après un « / » sur mobile, plutôt qu'au milieu d'un nom. */}
          {path.split("/").map((part, index, parts) => (
            <Fragment key={index}>
              {part}
              {index < parts.length - 1 ? (
                <>
                  /<wbr />
                </>
              ) : null}
            </Fragment>
          ))}
        </a>
      )),
    });
  }

  return (
    <dl className="mt-5 grid gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-[0.84rem] sm:ml-16 sm:grid-cols-[auto_minmax(0,1fr)]">
      {rows.map((row) => (
        <div key={row.key} className="contents">
          <dt className="pt-0.5 font-caps text-[0.6rem] uppercase tracking-[0.16em] text-muted">{row.label}</dt>
          <dd className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">{row.content}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Rend les passages `**en gras**` d'une entrée.
 *
 * Les textes du changelog utilisent ce balisage depuis le début. On ne gère que
 * le gras : un moteur Markdown complet sur des textes de traduction laisserait
 * passer du HTML.
 */
export function renderBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={index} className="font-medium text-parch">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

/** Une entrée du journal. */
export function ChangelogEntryCard({ entry }: { entry: ChangelogPublicEntry }) {
  const t = useTranslations("changelog");
  const locale = useLocale();
  const config = typeConfig[entry.type];
  const Icon = config.icon;

  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(toIntlLocale(locale), { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(
        new Date(`${entry.date}T12:00:00Z`),
      ),
    [locale, entry.date],
  );

  return (
    // Ancre = numéro de version : cible du saut rapide, et lien partageable
    // vers une version (#v2.4.0).
    <section id={`v${entry.version}`} className="scroll-mt-24">
    <DnaPanel className={`p-6 transition-colors hover:border-gold/40 ${config.borderColor}`}>
      <div className="mb-4 flex items-start gap-4">
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center border ${config.borderColor} ${config.bgColor} text-parch`}
        >
          <Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl text-parch">{entry.title}</h2>
            <span
              className={`rounded-sm border px-2.5 py-0.5 font-caps text-[0.56rem] uppercase tracking-[0.16em] ${config.borderColor} ${config.bgColor} text-parch`}
            >
              {t(`types.${entry.type}`)}
            </span>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span className="font-caps font-semibold text-gold">v{entry.version}</span>
            <span aria-hidden>•</span>
            <time dateTime={entry.date}>{dateLabel}</time>
            {/* Une entrée non traduite s'affiche dans sa langue d'origine : on
                indique laquelle. */}
            {entry.locale !== locale ? (
              <span className="font-mono text-[0.66rem] uppercase text-muted-2">{entry.locale}</span>
            ) : null}
          </div>
          {entry.description ? <p className="leading-relaxed text-parch/85">{entry.description}</p> : null}
        </div>
      </div>

      {entry.items.length > 0 ? (
        <div className="ml-16 space-y-2">
          {entry.items.map((item, index) => (
            <div key={index} className="flex items-start gap-3 text-parch/85">
              <span aria-hidden className="mt-1 shrink-0 text-gold">
                ◇
              </span>
              <span className="leading-relaxed">{renderBold(item)}</span>
            </div>
          ))}
        </div>
      ) : null}

      {hasChangelogLinks(entry.links) ? <ChangelogEntryLinks links={entry.links} /> : null}
    </DnaPanel>
    </section>
  );
}
