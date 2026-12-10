/**
 * Liens d'une entrée du journal : les sources officielles de ce qu'elle dit du
 * jeu, et les commits et fichiers du dépôt public qui l'ont livrée.
 *
 * Aucun accès base ici : l'admin, l'API et la page publique l'importent tous.
 * Les liens ne dépendent pas de la langue, ils vivent donc hors des traductions.
 */

export type ChangelogSource = {
  url: string;
  /** Texte du lien. Vide : on affiche le domaine. */
  label: string;
};

export type ChangelogLinks = {
  sources: ChangelogSource[];
  /** SHA, du plus récent au plus ancien. */
  commits: string[];
  /** Chemins depuis la racine du dépôt. */
  files: string[];
};

export const EMPTY_CHANGELOG_LINKS: ChangelogLinks = { sources: [], commits: [], files: [] };

export const REPOSITORY_URL = "https://github.com/pedrokarim/dna-interactive";

export const CHANGELOG_LINK_LIMITS = { sources: 10, commits: 20, files: 30 } as const;

/** SHA git, abrégé (7) ou complet (40). */
export const COMMIT_PATTERN = /^[0-9a-f]{7,40}$/i;

/** Chemin relatif sans remontée (`..`) ni racine absolue. */
const FILE_PATTERN = /^[\w.\-[\]()@+]+(\/[\w.\-[\]()@+]+)*$/;

export function isValidCommit(value: string): boolean {
  return COMMIT_PATTERN.test(value);
}

export function isValidFilePath(value: string): boolean {
  return value.length <= 200 && FILE_PATTERN.test(value) && !value.split("/").includes("..");
}

/** Seul `https` passe : un lien `javascript:` ou `data:` n'a rien à faire dans le journal. */
export function isValidSourceUrl(value: string): boolean {
  if (value.length > 500) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function commitUrl(sha: string): string {
  return `${REPOSITORY_URL}/commit/${sha}`;
}

/**
 * Lien figé sur un commit : le fichier tel qu'il était à la livraison, même
 * s'il a été déplacé ou supprimé depuis. Sans commit, la branche `main`.
 */
export function fileUrl(path: string, ref: string | undefined): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${REPOSITORY_URL}/blob/${ref ?? "main"}/${encoded}`;
}

export function shortSha(sha: string): string {
  return sha.slice(0, 7);
}

export function sourceLabel(source: ChangelogSource): string {
  if (source.label) return source.label;
  try {
    return new URL(source.url).hostname.replace(/^www\./, "");
  } catch {
    return source.url;
  }
}

/** Ligne de saisie de l'admin : `https://… | libellé`, le libellé est facultatif. */
export function parseSourceLine(line: string): ChangelogSource {
  const [url, ...rest] = line.split("|");
  return { url: url.trim(), label: rest.join("|").trim() };
}

export function formatSourceLine(source: ChangelogSource): string {
  return source.label ? `${source.url} | ${source.label}` : source.url;
}

/**
 * Lecture tolérante de la colonne `links` : une valeur mal formée ou une clé
 * absente donne une liste vide au lieu de casser la page.
 */
export function normalizeChangelogLinks(raw: unknown): ChangelogLinks {
  if (!raw || typeof raw !== "object") return EMPTY_CHANGELOG_LINKS;
  const value = raw as Record<string, unknown>;
  const strings = (list: unknown) =>
    Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : [];

  const sources = Array.isArray(value.sources)
    ? value.sources
        .filter(
          (item): item is { url: string; label?: unknown } =>
            Boolean(item) && typeof item === "object" && typeof (item as { url?: unknown }).url === "string",
        )
        .filter((item) => isValidSourceUrl(item.url))
        .map((item) => ({ url: item.url, label: typeof item.label === "string" ? item.label : "" }))
    : [];

  return {
    sources,
    commits: strings(value.commits).filter(isValidCommit),
    files: strings(value.files).filter(isValidFilePath),
  };
}

export function hasChangelogLinks(links: ChangelogLinks): boolean {
  return links.sources.length + links.commits.length + links.files.length > 0;
}
