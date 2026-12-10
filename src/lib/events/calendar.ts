/**
 * Calendrier des événements de Duet Night Abyss : la liste curée et la logique
 * pure de la frise.
 *
 * Liste tenue à la main (versions 1.5 à 1.8), à mettre à jour à chaque version.
 * Les dates viennent des notes de version officielles et des annonces du compte
 * officiel du jeu. Les événements de la 1.4 et ceux de la 1.5 finis avant le
 * 20 août ne sont plus dans la liste, ils restent en base. Aucune source tierce
 * n'est créditée au front.
 *
 * Dates : `start` et `end` sont des jours inclus. Les événements ferment à une
 * heure précise (UTC+8, fuseau serveur). Une clôture le 1er septembre à 05:00
 * garde `end` au 1er septembre (encore ouvert ce jour-là), une clôture le
 * 5 septembre à 00:00 met `end` au 4. L'heure exacte est rappelée dans
 * `description` quand elle peut tromper.
 *
 * 1.6 (sortie le 8 septembre 2026) : Falsi n'a pas de bannière de personnage,
 * elle s'obtient avec ses Secret Letters au théâtre immersif ou en boutique.
 * « Where the Long Road Leads » est une Myriad de skin : elle donne « Stalking
 * Silence », la tenue limitée de Falsi. Sa fin au 19 octobre et la Myriad
 * « Nocturnal Narration » viennent des notes de la 1.7.
 *
 * 1.7 « Towards the Dawn » (sortie le 20 octobre 2026) : périodes tirées des
 * notes de version. Le programme annoncé avant la sortie est dans
 * `docs/version-1-7-towards-the-dawn.md`.
 *
 * 1.8 « Where the Whistle Calls » (1er décembre 2026) : périodes tirées de l'avis
 * de mise à jour officiel, vérifiées sur les notes Steam du 1er décembre. La
 * connexion du 24 novembre vient des données du jeu (`EventMain` 101021).
 *
 * La frise défile sans borne : une plage rendue (`rangeStart` + nombre de
 * jours) qui s'agrandit quand on touche un bord, une échelle en px/jour qui
 * dépend du zoom, et des événements chargés par fenêtre autour de la zone vue.
 *
 * « Aujourd'hui », c'est l'horloge locale du visiteur (`localTodayIso`), côté
 * client. Les fonctions du module restent pures : la date du jour arrive
 * toujours en paramètre, on ne la lit jamais ici (SSR sans surprise, testable).
 */

export type EventCategory = "Bannière" | "Arme" | "Événement" | "Épreuve" | "Récompense";

export type CalendarEvent = {
  id: string;
  title: string;
  category: EventCategory;
  start: string; // ISO date (inclus)
  end: string; // ISO date (inclus)
  href?: string;
  /**
   * Visuel officiel (key art) : vignette dans la barre de la frise, grande
   * image dans la fiche. En paysage de préférence, une image carrée est
   * recadrée (`object-cover`).
   */
  image?: string;
  /**
   * Série à laquelle appartient l'événement (« Bountiful Day », « Phoxhunter
   * Summit »…) : relie ses éditions successives dans la fiche. Vide = déduite
   * du titre par `seriesFromTitle` ; à saisir en admin quand le titre trompe.
   */
  series?: string;
  /** Texte affiché dans la fiche de l'événement. */
  description?: string;
  /**
   * Annonce officielle d'où vient l'événement (site officiel, annonce Steam de
   * l'éditeur, PV officiel). Jamais d'agrégateur ni de site concurrent. Vide
   * tant que rien d'officiel n'est publié.
   */
  sourceUrl?: string;
};

/* Annonces officielles réutilisées par plusieurs événements. */
/** Notes de version officielles 1.5 « Paradise Prelude » (source de toutes les dates 1.5). */
const SRC_V15 = "https://store.steampowered.com/news/app/3950020/view/1839041357036785";
const SRC_V15_EVENT = "https://duetnightabyss.dna-panstudio.com/dna-event/en/";
/* Annonces d'événement publiées sur le compte officiel du jeu. */
const SRC_V15_ENSEMBLE = "https://x.com/DNAbyss_EN/status/2084927398106255537";
const SRC_V15_EDGE = "https://x.com/DNAbyss_EN/status/2087388611805397497";
const SRC_V15_SOJOURN = "https://x.com/DNAbyss_EN/status/2089562936113279405";
const SRC_V15_GLEANINGS = "https://x.com/DNAbyss_EN/status/2089925328202326067";
const SRC_V15_BOUNTIFUL = "https://x.com/DNAbyss_EN/status/2089910242180034671";
const SRC_V15_PHOXHUNTER = "https://x.com/DNAbyss_EN/status/2091737265458586108";
/* Annonces de la version 1.6 « Paradise's 22nd White Bunny » (sortie le 8 septembre 2026). */
const SRC_V16_BARDS_TOME = "https://x.com/DNAbyss_EN/status/2094349488383197537";
const SRC_V16_CIVIC = "https://x.com/DNAbyss_EN/status/2094666568365953062";
/** Vitrine officielle en jeu de la bannière de skin « Where the Long Road Leads ». */
const SRC_V16_LONG_ROAD = "https://www.youtube.com/watch?v=bX2MtRcyaJQ";
/* Annonces de la seconde moitié de la 1.6, publiées sur le compte officiel du jeu. */
const SRC_V16_CAPRICCIO = "https://x.com/DNAbyss_EN/status/2104420841698340888";
const SRC_V16_REMNANTS = "https://x.com/DNAbyss_EN/status/2105145615558795491";
const SRC_V16_BOUNTIFUL = "https://x.com/DNAbyss_EN/status/2105508007857525103";
const SRC_V16_PHOXHUNTER = "https://x.com/DNAbyss_EN/status/2107319942966325636";
/** Notes de version officielles 1.6 (source de toutes les périodes 1.6). */
const SRC_V16 = "https://steamcommunity.com/games/3950020/announcements/detail/676256891013171560";
/* Annonces de la version 1.7 « Towards the Dawn ». */
const SRC_V17_FLAME_REKINDLED = "https://x.com/DNAbyss_EN/status/2110219043135258965";
/** Calendrier officiel de la version : seule source nommant les rotations en cours. */
const SRC_V17_CALENDAR = "https://x.com/DNAbyss_EN/status/2112030987236397202";
const SRC_V17_COSMETICS = "https://x.com/DNAbyss_EN/status/2116017253359694208";
const SRC_V17_EVERMORE = "https://x.com/DNAbyss_EN/status/2116742027698151700";
/** Notes de version officielles 1.7 « Towards the Dawn » (source de toutes les dates 1.7). */
const SRC_V17 = "https://steamcommunity.com/games/3950020/announcements/detail/692023294602250674";
/** Correctif officiel des notes : Nocturnal Echoes bascule à 05:00, le reste à 10:00. */
const SRC_V17_ROTATION_FIX = "https://x.com/DNAbyss_EN/status/2119682410564784321";
/* Annonces de la version 1.8 « Where the Whistle Calls ». */
const SRC_V18_PV = "https://x.com/DNAbyss_EN/status/2123597203490935100";
/** Avis officiel de mise à jour 1.8 (source de toutes les dates 1.8), pas encore repris sur Steam le 28/11. */
const SRC_V18 = "https://duetnightabyss.dna-panstudio.com/en/#/news/content?id=9481";
const SRC_V18_LOGIN = "https://x.com/DNAbyss_EN/status/2124744766160048402";
const SRC_V18_FRIGHTFUL = "https://x.com/DNAbyss_EN/status/2126133915106549982";
const SRC_V18_CALENDAR = "https://x.com/DNAbyss_EN/status/2127251272260792328";
const SRC_V18_SHOP = "https://x.com/DNAbyss_EN/status/2128700829570126094";

export const CATEGORIES: EventCategory[] = ["Bannière", "Arme", "Événement", "Épreuve", "Récompense"];

export const CATEGORY_TINT: Record<EventCategory, string> = {
  Bannière: "var(--color-crimson-bright)",
  Arme: "var(--color-gold)",
  Événement: "var(--color-anemo)",
  Épreuve: "var(--color-electro)",
  Récompense: "var(--color-hydro)",
};

/* --------------------------------------------------------------- versions du jeu */

export type GameVersion = { version: string; name: string; start: string };

/** Sorties de version (premier jour, UTC+8). La 1.4 finit le 27 juillet, la 1.5 sort le lendemain. */
// shortcut: liste tenue à la main, à passer en base quand l'admin du calendrier saura saisir une version
export const GAME_VERSIONS: GameVersion[] = [
  { version: "1.5", name: "Paradise Prelude", start: "2026-07-28" },
  { version: "1.6", name: "Paradise's 22nd White Bunny", start: "2026-09-08" },
  { version: "1.7", name: "Towards the Dawn", start: "2026-10-20" },
  { version: "1.8", name: "Where the Whistle Calls", start: "2026-12-01" },
];

/** Version en cours à une date donnée, `null` avant la première version connue. */
export function versionAt(iso: string): GameVersion | null {
  let found: GameVersion | null = null;
  for (const v of GAME_VERSIONS) if (iso >= v.start) found = v;
  return found;
}

/* --------------------------------------------------------------- séries */

/**
 * Série déduite du titre, pour relier les éditions d'un même événement. On
 * retire la version « (1.7) », ce qui suit un tiret (« Partie 2 », « co-op »…)
 * et le « II » final, puis on garde le préfixe avant « : » (« Bard's Tome :
 * Stellar Sonata » donne « Bard's Tome »). Toutes les connexions forment une
 * seule série. Exception pour le théâtre immersif : « Ensemble Act » et les
 * rotations de personnage (« Immersive Theatre : « Falsi » ») restent deux
 * séries.
 */
export function seriesFromTitle(title: string): string {
  if (/connexion/i.test(title)) return "Récompense de connexion";
  // Espaces insécables ramenées à des espaces simples : sinon « Ensemble Act » saisi
  // avec une insécable avant le deux-points formait une série à part.
  let t = title.replace(/\s+/g, " ").replace(/\s*\(\d+\.\d+\)\s*/g, " ").trim();
  t = t.split(/\s[—–-]\s/)[0].trim();
  const prefixed = /^(.+?)\s:\s(.+)$/.exec(t);
  if (prefixed) {
    const [, prefix, rest] = prefixed;
    if (prefix === "Immersive Theatre") t = rest.startsWith("«") ? "Immersive Theatre : personnage" : t;
    else t = prefix;
  }
  return t.replace(/\s+II$/, "").trim();
}

/** Série d'un événement : celle saisie en admin, sinon celle déduite du titre. */
export function eventSeries(ev: Pick<CalendarEvent, "title" | "series">): string {
  return ev.series?.trim() || seriesFromTitle(ev.title);
}

export type EventHistory = {
  /** Toutes les éditions de la série, la plus ancienne d'abord (l'événement compris). */
  editions: CalendarEvent[];
  /** Derniers événements de la même catégorie, d'une autre série, finis avant son début. */
  previousInCategory: CalendarEvent[];
};

/** Éditions d'un événement et ses prédécesseurs de même catégorie, parmi `candidates`. */
export function eventHistory(ev: CalendarEvent, candidates: CalendarEvent[], previousLimit = 4): EventHistory {
  const series = eventSeries(ev);
  const byStart = (a: CalendarEvent, b: CalendarEvent) =>
    a.start === b.start ? a.id.localeCompare(b.id) : a.start < b.start ? -1 : 1;
  const editions = candidates.filter((c) => c.id === ev.id || eventSeries(c) === series);
  if (!editions.some((c) => c.id === ev.id)) editions.push(ev);
  editions.sort(byStart);
  const previousInCategory = candidates
    .filter((c) => c.category === ev.category && c.id !== ev.id && eventSeries(c) !== series && c.end < ev.start)
    .sort((a, b) => (a.end === b.end ? byStart(b, a) : a.end > b.end ? -1 : 1))
    .slice(0, previousLimit);
  return { editions, previousInCategory };
}

/** Zooms disponibles = nombre de jours tenant dans la largeur visible. */
export const CALENDAR_ZOOMS = [14, 30, 60] as const;
export type CalendarZoom = (typeof CALENDAR_ZOOMS)[number];
export const DEFAULT_ZOOM: CalendarZoom = 30;

export const CALENDAR_EVENTS: CalendarEvent[] = [
  /* ------------------------------------------------ patch 1.5 « Paradise Prelude » */
  { id: "paradise-prelude", title: "Paradise Prelude — événement web", category: "Récompense", start: "2026-07-23", end: "2026-09-03", image: "/assets/official-v1.5/banner-paradise-prelude.webp", description: "Événement web de la version 1.5 : Ada offerte et récompenses à réclamer.", sourceUrl: SRC_V15_EVENT },
  { id: "nocturne-in-white", title: "Nocturne in White", category: "Bannière", start: "2026-07-28", end: "2026-09-07", image: "/assets/official-v1.5/image-snowlight.webp", description: "Bannière Myriad limitée de la version 1.5 — inclut le skin « Snowlight Chase » d'Ada.", sourceUrl: SRC_V15 },
  { id: "oceans-distant-rhythm", title: "Ocean's Distant Rhythm — rerun skin Fushu", category: "Bannière", start: "2026-07-28", end: "2026-09-07", image: "/assets/worldview/worldview-1-3-6.webp", description: "Rerun limité de la bannière Myriad du skin de Fushu.", sourceUrl: SRC_V15 },
  { id: "bloomfield-tales-untold", title: "Bloomfield Station : Tales Untold", category: "Événement", start: "2026-07-28", end: "2026-09-07", image: "/assets/worldview/worldview-1-4-2.webp", description: "Chapitre d'histoire de la version 1.5 autour de la gare de Flodia Bloomfield.", sourceUrl: SRC_V15 },
  { id: "white-bunnies-invitation", title: "White Bunnies' Invitation — connexion", category: "Récompense", start: "2026-07-28", end: "2026-09-07", image: "/assets/worldview/worldview-1-3-3.webp", description: "Cumule tes connexions jusqu'au 7 septembre pour 10 Sabliers immaculés.", sourceUrl: SRC_V15 },
  { id: "treasure-hunt-trials", title: "Treasure Hunt Trials", category: "Épreuve", start: "2026-07-28", end: "2026-09-08", image: "/assets/worldview/worldview-1-3-8.webp", description: "Simulation calquée sur l'Incense Proving de Huaxu : franchis les paliers pour des récompenses (clôture le 8 septembre à 05:00 UTC+8).", sourceUrl: SRC_V15 },
  { id: "snowveil-fairytale", title: "Snowveil Fairytale — essai du skin d'Ada", category: "Événement", start: "2026-07-28", end: "2026-09-07", image: "/assets/official-v1.5/image-ada.webp", description: "Essaie la tenue hivernale d'Ada pendant toute la durée de la version 1.5." },
  { id: "bards-tome-summer-beat", title: "Bard's Tome : Summer Beat", category: "Récompense", start: "2026-07-28", end: "2026-09-07", image: "/assets/worldview/worldview-8.webp", description: "Passe saisonnier : accomplis les quêtes du Grimoire du barde pour monter les paliers de vers et récolter les récompenses." },
  { id: "great-chaos-mechapuppets", title: "Great Chaos of Mechapuppets", category: "Événement", start: "2026-07-30", end: "2026-09-07", image: "/assets/official-v1.5/image-mechapuppets.webp", description: "Événement de stratégie : déploie les pantins mécaniques et laisse le plateau trancher.", sourceUrl: SRC_V15 },
  { id: "immersive-theatre-ensemble-v15", title: "Immersive Theatre : Ensemble Act (1.5)", category: "Événement", start: "2026-08-06", end: "2026-09-06", image: "/assets/worldview/worldview-1-4-5.webp", description: "Co-op du théâtre immersif : prends le rôle de Lead, abats les boss en équipe et récolte les ressources de progression.", sourceUrl: SRC_V15_ENSEMBLE },
  { id: "edge-of-trial", title: "Edge of Trial", category: "Épreuve", start: "2026-08-13", end: "2026-09-01", image: "/assets/worldview/worldview-1-4-4.webp", description: "Épreuve de combat compétitive : croise le fer et affûte ta lame (rang d'épreuve Lv. 50, fin le 1ᵉʳ septembre à 05:00 UTC+8).", sourceUrl: SRC_V15_EDGE },
  { id: "crimson-mirage", title: "Crimson Mirage — skins Camilla & Hilda", category: "Bannière", start: "2026-08-18", end: "2026-09-29", image: "/assets/official-v1.5/image-crimson.webp", description: "Bannière de skins limitée : tenues « Nightfall Enchantress » pour Camilla et Hilda.", sourceUrl: SRC_V15 },
  { id: "starry-sojourn-v15", title: "Starry Sojourn — co-op (1.5)", category: "Événement", start: "2026-08-20", end: "2026-09-01", image: "/assets/worldview/worldview-7.webp", description: "Cumule du temps de jeu en zone coopérative pour réclamer les récompenses de l’événement.", sourceUrl: SRC_V15_SOJOURN },
  { id: "starry-gleanings-2", title: "Starry Gleanings II — commissions", category: "Événement", start: "2026-08-20", end: "2026-09-01", image: "/assets/worldview/worldview-1-3-5.webp", description: "Retour des commissions : accomplis-les pendant l’événement pour ouvrir les cadeaux Starglow.", sourceUrl: SRC_V15_GLEANINGS },
  { id: "bountiful-day-v15-p2", title: "Bountiful Day — Partie 2 (1.5)", category: "Événement", start: "2026-08-20", end: "2026-08-27", image: "/assets/worldview/worldview-1-4-3.webp", description: "Deuxième fenêtre de bonus : les commissions du Manuel du Noctoyager rapportent davantage de Demon Wedges.", sourceUrl: SRC_V15_BOUNTIFUL },
  { id: "phoxhunter-summit", title: "Phoxhunter Summit", category: "Épreuve", start: "2026-08-26", end: "2026-09-04", image: "/assets/worldview/worldview-1.webp", description: "Épreuve compétitive de fin de version en deux temps : phase de groupes, puis classement Apex pour des Phoxcoins à dépenser en boutique. Tous les ennemis sont faibles à l’Hydro ; clôture le 5 septembre à 00:00 UTC+8.", sourceUrl: SRC_V15_PHOXHUNTER },

  /* ------------------------------------- patch 1.6 « Paradise's 22nd White Bunny » */
  /* Sortie le 8 septembre 2026. Périodes tirées des notes de version (SRC_V16).
     Falsi n'a pas de bannière Myriad : elle s'obtient avec ses Secret Letters au
     théâtre immersif, ou en boutique. */
  { id: "bards-tome-rimeveil-nocturne", title: "Bard's Tome : Rimeveil Nocturne", category: "Récompense", start: "2026-09-08", end: "2026-10-19", image: "/assets/events/bards-tome-rimeveil-nocturne.webp", description: "Passe saisonnier de la version 1.6 : monte les paliers du Grimoire du barde pour la posture « Crystal Heart » et le skin d'arme « Emberfrost » (clôture le 19 octobre à 17:00 UTC+8).", sourceUrl: SRC_V16_BARDS_TOME },
  { id: "civic-ordinance", title: "Civic Ordinance — skins thématiques", category: "Événement", start: "2026-09-08", end: "2026-10-19", image: "/assets/events/civic-ordinance.webp", description: "Remise à durée limitée en boutique sur la gamme de skins « Civic Ordinance » : première vague de neuf personnages, à échanger contre des Plumules.", sourceUrl: SRC_V16_CIVIC },
  { id: "parade-itinerary", title: "Parade Itinerary", category: "Événement", start: "2026-09-08", end: "2026-10-19", image: "/assets/events/parade-itinerary.webp", description: "Événement principal de la version 1.6 : à travers monts et forêts, une ville étrange t'accueille dans un paradis de rêve (fin le 19 octobre à 17:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "where-the-long-road-leads", title: "Where the Long Road Leads – skin de Falsi", category: "Bannière", start: "2026-09-08", end: "2026-10-19", href: "/characters/falsi", image: "/assets/worldview/worldview-1-6-2.webp", description: "Bannière Myriad de la version 1.6. Elle ne donne pas Falsi, mais sa tenue limitée « Stalking Silence » : le personnage, lui, s'obtient au théâtre immersif ou en boutique.", sourceUrl: SRC_V16_LONG_ROAD },
  { id: "nocturnal-narration", title: "Nocturnal Narration – rerun skin Zhiliu", category: "Bannière", start: "2026-09-08", end: "2026-10-19", href: "/characters/zhiliu", image: "/assets/worldview/worldview-2.webp", description: "Retour limité de la Myriad du skin de Zhiliu, ouvert avec la version 1.6 (fin le 19 octobre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "immersive-theatre-falsi", title: "Immersive Theatre : « Falsi »", category: "Événement", start: "2026-09-08", end: "2026-09-29", href: "/characters/falsi", image: "/assets/worldview/worldview-1-6-1.webp", description: "Rotation du théâtre immersif : récupère les Secret Letters de Falsi et de « Stifled Howl » au Memento avant la bascule du 29 septembre à 10:00 UTC+8. Falsi s'achète aussi en boutique.", sourceUrl: SRC_V16 },
  { id: "stifled-howl", title: "Stifled Howl – arme de Falsi", category: "Arme", start: "2026-09-08", end: "2026-09-29", href: "/items/weapons/weapons-10405", image: "/assets/worldview/worldview-10.webp", description: "Secret Letters des doubles lames de Falsi, en vente au Memento pendant la rotation « Falsi » du théâtre immersif (jusqu'au 29 septembre à 10:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "way-of-the-penitent", title: "Way of the Penitent – connexion", category: "Récompense", start: "2026-09-08", end: "2026-10-19", image: "/assets/worldview/worldview-1-6-3.webp", description: "Connexion cumulée de la version 1.6 (fin le 19 octobre à 17:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "treasure-hunt-trials-v16", title: "Treasure Hunt Trials (1.6)", category: "Épreuve", start: "2026-09-08", end: "2026-10-20", image: "/assets/worldview/worldview-1-3-8.webp", description: "Simulation calquée sur l'Incense Proving de Huaxu : franchis les paliers pour des récompenses (clôture le 20 octobre à 05:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "opulent-rebate", title: "Opulent Rebate", category: "Récompense", start: "2026-09-08", end: "2026-10-19", image: "/assets/worldview/worldview-5.webp", description: "Événement de remboursement à durée limitée (fin le 19 octobre à 17:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "better-luno-than-never", title: "Better Luno than Never", category: "Épreuve", start: "2026-09-08", end: "2026-09-29", image: "/assets/worldview/worldview-1-4-1.webp", description: "Défi à durée limitée : Lulu Lunoloot se rend, ses Phoxenes à la main, et implore ta clémence. À toi de trancher (fin le 29 septembre à 05:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "vibrant-strokes", title: "Vibrant Strokes", category: "Événement", start: "2026-09-08", end: "2026-10-19", image: "/assets/worldview/worldview-9.webp", description: "Événement à durée limitée de la version 1.6 (fin le 19 octobre à 17:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "moments-in-frames", title: "Moments in Frames", category: "Événement", start: "2026-09-10", end: "2026-09-29", image: "/assets/worldview/worldview-3.webp", description: "Un photographe itinérant, près du Sanctuaire, te fait découvrir les Notes d'image : une autre façon de garder trace de ton voyage (fin le 29 septembre à 05:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "bountiful-day-v16-p1", title: "Bountiful Day – Partie 1 (1.6)", category: "Événement", start: "2026-09-10", end: "2026-09-17", image: "/assets/events/bountiful-day.webp", description: "Les commissions du Manuel du Noctoyager rapportent davantage de Demon Wedges (fin le 17 septembre à 05:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "starry-sojourn-v16", title: "Starry Sojourn – co-op (1.6)", category: "Événement", start: "2026-09-17", end: "2026-09-30", image: "/assets/worldview/worldview-7.webp", description: "Cumule du temps de jeu en coopération pour réclamer les récompenses de l'événement (fin le 30 septembre à 05:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "immersive-theatre-ensemble-v16", title: "Immersive Theatre : Ensemble Act (1.6)", category: "Événement", start: "2026-09-17", end: "2026-10-18", image: "/assets/worldview/worldview-1-4-5.webp", description: "Co-op du théâtre immersif : abats les boss en équipe. Jusqu'à 3 salles gratuites par semaine avec multiplicateur de récompenses fixe, remise à zéro le vendredi (fin le 18 octobre à 17:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "starry-gleanings-v16", title: "Starry Gleanings – commissions (1.6)", category: "Événement", start: "2026-09-24", end: "2026-10-12", image: "/assets/worldview/worldview-4.webp", description: "Accomplis des commissions pendant l'événement pour ouvrir les cadeaux (fin le 12 octobre à 05:00 UTC+8).", sourceUrl: SRC_V16 },
  { id: "sanguine-plume", title: "Sanguine Plume – arme de calamité", category: "Arme", start: "2026-09-29", end: "2026-10-19", href: "/items/weapons/weapons-20298", image: "/assets/worldview/worldview-1-3-6.webp", description: "Rotation « Blueprint : Sanguine Plume » du théâtre immersif. Dès le 29 septembre à 10:00 UTC+8, le Blueprint et le Prototype de ces doubles pistolets de calamité entrent définitivement au Memento.", sourceUrl: SRC_V16 },
  { id: "capriccio-of-whimsy", title: "Capriccio of Whimsy – skins Berenica & Psyche", category: "Bannière", start: "2026-09-29", end: "2026-11-09", image: "/assets/events/capriccio-of-whimsy.webp", description: "Nouveaux skins pour Berenica et Psyche : « la danseuse tourne sans fin, et le bal ne s'éteint jamais » (fin le 9 novembre à 17:00 UTC+8).", sourceUrl: SRC_V16_CAPRICCIO },
  { id: "bountiful-day-v16-p2", title: "Bountiful Day – Partie 2 (1.6)", category: "Événement", start: "2026-10-01", end: "2026-10-08", image: "/assets/events/bountiful-day.webp", description: "Deuxième fenêtre de bonus sur les commissions du Manuel du Noctoyager : le bonus de Demon Wedges se cumule jusqu'à six fois par jour (fin le 8 octobre à 05:00 UTC+8).", sourceUrl: SRC_V16_BOUNTIFUL },
  { id: "treasured-remnants", title: "Treasured Remnants", category: "Événement", start: "2026-10-01", end: "2026-10-13", image: "/assets/events/treasured-remnants.webp", description: "De vieux objets patinés par le temps, qui ne retrouvent leur éclat qu'entre les mains de ceux qui en ont besoin (fin le 13 octobre à 05:00 UTC+8).", sourceUrl: SRC_V16_REMNANTS },
  { id: "phoxhunter-summit-v16", title: "Phoxhunter Summit (1.6)", category: "Épreuve", start: "2026-10-07", end: "2026-10-16", image: "/assets/events/phoxhunter-summit.webp", description: "Épreuve compétitive de fin de version. Les contres élémentaires ont été retirés pour cette édition (clôture le 17 octobre à 00:00 UTC+8).", sourceUrl: SRC_V16_PHOXHUNTER },

  /* ------------------------------------------------ version 1.7 « Towards the Dawn » */
  /* Sortie le 20 octobre 2026 après la maintenance (08:00–15:00 UTC+8). Toutes les
     périodes viennent des notes de version officielles (SRC_V17). Rhythm: Flamewrought
     s'obtient via ses Secret Letters au théâtre immersif, ou en boutique : comme
     Falsi, elle n'a pas de bannière de personnage. Les deux Myriads de la version
     sont des bannières de skins. */
  { id: "a-flame-rekindled", title: "A Flame Rekindled – connexion", category: "Récompense", start: "2026-10-15", end: "2026-10-27", image: "/assets/events/a-flame-rekindled.webp", description: "Connexion d'avant-version de « Towards the Dawn » : connecte-toi 5 jours différents pour des Sabliers immaculés, des Indices de Mandat scellé, des Carmine Globules, des Luno Memento et des pièces (fin le 27 octobre à 05:00 UTC+8).", sourceUrl: SRC_V17_FLAME_REKINDLED },
  { id: "immersive-theatre-flamewrought", title: "Immersive Theatre : « Rhythm: Flamewrought »", category: "Événement", start: "2026-10-20", end: "2026-11-10", href: "/characters/rhythm-flamewrought", image: "/assets/events/immersive-theatre-flamewrought.webp", description: "Rotation du théâtre immersif : récupère les Secret Letters de Rhythm: Flamewrought et de « Blessed Burden » en jouant le Répertoire à l'affiche, avant la bascule du 10 novembre à 10:00 UTC+8. Flamewrought s'achète aussi en boutique.", sourceUrl: SRC_V17 },
  { id: "nocturnal-echoes-falsi", title: "Nocturnal Echoes : Falsi & Stifled Howl", category: "Événement", start: "2026-10-20", end: "2026-11-10", href: "/characters/falsi", image: "/assets/worldview/worldview-1-6-1.webp", description: "Rotation de Nocturnal Echoes : le calendrier officiel met en avant les Secret Letters de Falsi et de « Stifled Howl ». Les récompenses tournent chaque mardi, sans remise à zéro de la progression hebdomadaire ; celles de Yuming, « Venial Sinscales » et « Cloudveil Unfurl » quittent le mode le 10 novembre à 05:00 UTC+8.", sourceUrl: SRC_V17_CALENDAR },
  { id: "secret-letter-shop-zhiliu", title: "Secret Letter Shop : Zhiliu & Eternal Farewell", category: "Événement", start: "2026-10-20", end: "2026-11-10", href: "/characters/zhiliu", image: "/assets/worldview/worldview-1-3-1.webp", description: "Rotation du Secret Letter Shop : le calendrier officiel met en avant les Secret Letters de Zhiliu et d'« Eternal Farewell », échangeables en permanence.", sourceUrl: SRC_V17_CALENDAR },
  { id: "blessed-burden", title: "Blessed Burden – arme de Flamewrought", category: "Arme", start: "2026-10-20", end: "2026-11-10", href: "/items/weapons/weapons-20306", image: "/assets/events/blessed-burden.webp", description: "Lance-grenades de Rhythm: Flamewrought, permanent dès la mise à jour (forge ou boutique). Ses Secret Letters sont au Memento du théâtre immersif jusqu'au 10 novembre à 10:00 UTC+8.", sourceUrl: SRC_V17 },
  { id: "threads-between-reverie", title: "Threads Between Reverie – skin de Flamewrought", category: "Bannière", start: "2026-10-20", end: "2026-11-30", href: "/characters/rhythm-flamewrought", image: "/assets/events/threads-between-reverie.webp", description: "Myriad limitée de la version 1.7 : la tenue « Veil In Shadows » de Rhythm: Flamewrought (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "will-beneath-the-wings", title: "Will beneath the Wings – rerun", category: "Bannière", start: "2026-10-20", end: "2026-11-30", image: "/assets/events/will-beneath-the-wings.webp", description: "Retour limité de la Myriad du skin « Volant Viridity » (fin le 30 novembre à 17:00 UTC+8 ; échange en boutique Prism jusqu'au 7 décembre à 17:00).", sourceUrl: SRC_V17 },
  { id: "bards-tome-stellar-sonata", title: "Bard's Tome : Stellar Sonata", category: "Récompense", start: "2026-10-20", end: "2026-11-30", image: "/assets/worldview/worldview-8.webp", description: "Passe saisonnier de la version 1.7 : l'édition Collector donne le skin d'arme « Cosmic Invitation – Sword » (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "treasure-hunt-trials-v17", title: "Treasure Hunt Trials (1.7)", category: "Épreuve", start: "2026-10-20", end: "2026-12-01", image: "/assets/worldview/worldview-1-3-8.webp", description: "Simulation calquée sur l'Incense Proving de Huaxu : franchis les paliers pour des récompenses (clôture le 1ᵉʳ décembre à 05:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "anniversary-splendor", title: "Anniversary Splendor", category: "Récompense", start: "2026-10-20", end: "2026-11-30", image: "/assets/worldview/worldview-1-6-3.webp", description: "Récompenses d'anniversaire à réclamer pendant l'événement (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "as-tomorrow-nears", title: "As Tomorrow Nears – connexion", category: "Récompense", start: "2026-10-20", end: "2026-11-30", image: "/assets/events/as-tomorrow-nears.webp", description: "Connecte-toi 7 jours pour réclamer 10 Sabliers prismatiques (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "the-flame-shell-be", title: "The Flame She'll Be", category: "Événement", start: "2026-10-20", end: "2026-11-30", href: "/characters/rhythm-flamewrought", image: "/assets/events/the-flame-shell-be.webp", description: "Événement d'histoire de Rhythm: Flamewrought : sous le phare éteint, le vent d'Icelake reste glacial, et elle frappe aux portes pour réchauffer ceux qui sont dedans (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "fading-echoes-adrift", title: "Fading Echoes Adrift – skins Fina & Rhythm", category: "Bannière", start: "2026-10-20", end: "2026-11-30", image: "/assets/events/fading-echoes-adrift.webp", description: "Retour à durée limitée des skins « Whispers Unspoken » de Fina et de Rhythm (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "vibrant-strokes-v17", title: "Vibrant Strokes (1.7)", category: "Événement", start: "2026-10-20", end: "2026-11-30", image: "/assets/events/vibrant-strokes-v17.webp", description: "Collectionne les skins désignés pendant l'événement pour gagner des points et débloquer des récompenses (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "new-cosmetics-v17", title: "Nouveaux cosmétiques en boutique (1.7)", category: "Événement", start: "2026-10-20", end: "2026-11-30", href: "/cosmetics", image: "/assets/events/new-cosmetics-v17.webp", description: "En boutique depuis le 20 octobre : le skin d'arme « Emberfrost – Greatsword », les apparences « Prank-o'-Lantern » et les montures « Throne of Contemplation ». « Cosmic Invitation – Sword » s'obtient, lui, avec l'édition Collector du Bard's Tome.", sourceUrl: SRC_V17_COSMETICS },
  { id: "bountiful-day-v17-p1", title: "Bountiful Day – Partie 1 (1.7)", category: "Événement", start: "2026-10-29", end: "2026-11-05", image: "/assets/events/bountiful-day.webp", description: "Les commissions du Manuel du Noctoyager rapportent davantage de Demon Wedges (fin le 5 novembre à 05:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "starry-sojourn-v17", title: "Starry Sojourn – co-op (1.7)", category: "Événement", start: "2026-10-29", end: "2026-11-16", image: "/assets/events/starry-sojourn-v17.webp", description: "Joue en coopération régionale : les récompenses dépendent du temps de jeu cumulé (fin le 16 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "nocturnal-evermore", title: "Nocturnal Evermore", category: "Épreuve", start: "2026-11-02", end: "2026-11-22", image: "/assets/events/nocturnal-evermore.webp", description: "Nouveau mode jouable en coopération : vaincs le cauchemar qui ne finit jamais en affrontant cinq boss, en mode Evermore ou Extreme Challenge. Les récompenses du mode Evermore sont plafonnées chaque semaine, avec remise à zéro le lundi à 05:00 (heure serveur). Du 2 novembre à 10:00 au 22 novembre à 17:00 UTC+8.", sourceUrl: SRC_V17_EVERMORE },
  { id: "starry-gleanings-v17", title: "Starry Gleanings II – commissions (1.7)", category: "Événement", start: "2026-11-05", end: "2026-11-16", image: "/assets/worldview/worldview-4.webp", description: "Accomplis des Secret Letter Commissions pendant l'événement pour réclamer les récompenses (fin le 16 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "immersive-theatre-ensemble-v17", title: "Immersive Theatre : Ensemble Act (1.7)", category: "Événement", start: "2026-11-06", end: "2026-12-03", image: "/assets/worldview/worldview-1-4-5.webp", description: "Co-op du théâtre immersif : montez ensemble sur scène et menez la représentation jusqu'à son final (fin le 3 décembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "endless-enigma", title: "Endless Enigma – arme de calamité", category: "Arme", start: "2026-11-10", end: "2026-11-30", href: "/items/weapons/weapons-10199", image: "/assets/events/endless-enigma.webp", description: "Rotation « Blueprint : Endless Enigma » du théâtre immersif. Dès le 10 novembre à 10:00 UTC+8, le Blueprint et le Prototype de cette épée de calamité entrent définitivement au Memento (rotation jusqu'au 30 novembre à 17:00).", sourceUrl: SRC_V17 },
  { id: "the-hatters-banquet", title: "The Hatter's Banquet – arc", category: "Arme", start: "2026-11-10", end: "2026-11-30", href: "/items/weapons/weapons-20605", image: "/assets/worldview/worldview-3.webp", description: "Nouvel arc long, permanent dès le 10 novembre à 10:00 UTC+8 (forge ou boutique). Ses Secret Letters se gagnent dans Nocturnal Echoes.", sourceUrl: SRC_V17 },
  { id: "nocturnal-echoes-flamewrought", title: "Nocturnal Echoes : Flamewrought, Blessed Burden & The Hatter's Banquet", category: "Événement", start: "2026-11-10", end: "2026-11-30", href: "/characters/rhythm-flamewrought", image: "/assets/events/immersive-theatre-flamewrought.webp", description: "Dès le 10 novembre à 05:00 UTC+8, les Secret Letters de Rhythm: Flamewrought, de « Blessed Burden » et de « The Hatter's Banquet » deviennent les récompenses de défi de Nocturnal Echoes.", sourceUrl: SRC_V17_ROTATION_FIX },
  { id: "secret-letter-shop-yuming", title: "Secret Letter Shop : Yuming, Venial Sinscales & Cloudveil Unfurl", category: "Événement", start: "2026-11-10", end: "2026-12-22", href: "/characters/yuming", image: "/assets/worldview/worldview-1-3-2.webp", description: "Dès le 10 novembre à 10:00 UTC+8, les Secret Letters de Yuming, de « Venial Sinscales » et de « Cloudveil Unfurl » s'échangent en permanence au Secret Letter Shop. Le calendrier de la 1.8 les garde à l'affiche jusqu'au 22 décembre, quand Su Yi prend la place.", sourceUrl: SRC_V17 },
  { id: "atelier-of-candy-dreams", title: "Atelier of Candy Dreams – skins Lisbell, Truffle & Filbert", category: "Bannière", start: "2026-11-10", end: "2026-12-21", image: "/assets/worldview/worldview-11.webp", description: "Skins de la gamme « Treats Galore » pour Lisbell et pour Truffle et Filbert, et d'autres cosmétiques pendant l'événement (fin le 21 décembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "bountiful-day-v17-p2", title: "Bountiful Day – Partie 2 (1.7)", category: "Événement", start: "2026-11-12", end: "2026-11-19", image: "/assets/events/bountiful-day.webp", description: "Deuxième fenêtre de bonus sur les commissions du Manuel du Noctoyager (fin le 19 novembre à 05:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "friendly-games", title: "Friendly Games", category: "Épreuve", start: "2026-11-12", end: "2026-11-23", image: "/assets/events/friendly-games.webp", description: "Lulu Lunoloot, à terre, propose de régler ça « entre gens civilisés » : relève son petit défi et le butin est à toi (fin le 23 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "phoxhunter-summit-v17", title: "Phoxhunter Summit (1.7)", category: "Épreuve", start: "2026-11-18", end: "2026-12-05", image: "/assets/events/phoxhunter-summit-v17.webp", description: "Épreuve compétitive de fin de version, dans une formule revue (clôture le 5 décembre à 05:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "wishens-daring-adventures", title: "Wishen's Daring Adventures", category: "Événement", start: "2026-11-19", end: "2026-11-30", image: "/assets/worldview/worldview-6.webp", description: "Des êtres inexplicables réveillent l'envie d'aventure. Prérequis : la quête « Go, Geniemons! » (fin le 30 novembre à 17:00 UTC+8).", sourceUrl: SRC_V17 },
  { id: "where-the-whistle-calls-login", title: "Where the Whistle Calls – connexion", category: "Récompense", start: "2026-11-24", end: "2026-12-05", href: "/characters/katya", image: "/assets/events/where-the-whistle-calls-login.webp", description: "Connexion d'avant-version de la 1.8 : connecte-toi 5 jours différents pour réclamer les récompenses (du 24 novembre à 10:00 au 5 décembre à 17:00 UTC+8).", sourceUrl: SRC_V18_LOGIN },
  { id: "version-1-8-launch", title: "Version 1.8 : Where the Whistle Calls", category: "Événement", start: "2026-12-01", end: "2026-12-01", href: "/characters/katya", image: "/assets/events/where-the-whistle-calls.webp", description: "Sortie de la version 1.8 le 1ᵉʳ décembre à 15:00 UTC+8, après une maintenance commencée à 08:00. Katya s'obtient gratuitement au théâtre immersif ; sa Myriad « Frightful Grins » ouvre le même jour, et le katana de calamité « Unfathomed Zenith » arrive au Memento le 22 décembre.", sourceUrl: SRC_V18 },
  /* Version 1.8 « Where the Whistle Calls », d'après l'avis de mise à jour officiel. */
  { id: "immersive-theatre-katya", title: "Immersive Theatre : « Katya »", category: "Événement", start: "2026-12-01", end: "2026-12-22", href: "/characters/katya", image: "/assets/events/immersive-theatre-katya.webp", description: "Rotation du théâtre immersif : les Secret Letters de Katya et de « The Genius's Rhapsody » sont dans les récompenses limitées du Répertoire jusqu'au 22 décembre à 10:00 UTC+8. Katya s'achète aussi en boutique.", sourceUrl: SRC_V18 },
  { id: "the-geniuss-rhapsody", title: "The Genius's Rhapsody – pistolet", category: "Arme", start: "2026-12-01", end: "2026-12-22", image: "/assets/worldview/worldview-1-3-4.webp", description: "Nouveau pistolet, permanent dès la mise à jour (forge ou boutique). Ses Secret Letters s'achètent au Memento du théâtre immersif jusqu'au 22 décembre à 10:00 UTC+8.", sourceUrl: SRC_V18 },
  { id: "secret-letter-shop-v18-weapons", title: "Secret Letter Shop : Skyfall Duality, Trigon Muse, Aureate Drift, Jagged Growl & Gloam Oath", category: "Événement", start: "2026-12-01", end: "2026-12-22", image: "/assets/worldview/worldview-1-3-1.webp", description: "Dès le 1ᵉʳ décembre à 10:00 UTC+8, les Secret Letters de cinq armes s'échangent en permanence au Secret Letter Shop : « Skyfall Duality », « Trigon Muse », « Aureate Drift », « Jagged Growl » et « Gloam Oath ».", sourceUrl: SRC_V18 },
  { id: "nocturnal-echoes-flamewrought-v18", title: "Nocturnal Echoes : Flamewrought & Blessed Burden", category: "Événement", start: "2026-12-01", end: "2026-12-22", href: "/characters/rhythm-flamewrought", image: "/assets/events/immersive-theatre-flamewrought.webp", description: "Début de la 1.8 : les Secret Letters de Rhythm: Flamewrought et de « Blessed Burden » restent les récompenses de défi de Nocturnal Echoes, jusqu'à l'arrivée de Katya le 22 décembre à 05:00 UTC+8. « The Hatter's Banquet » n'en fait plus partie.", sourceUrl: SRC_V18_CALENDAR },
  { id: "grace-upon-the-benign-night-rerun", title: "Grace Upon the Benign Night – rerun skin de Flora", category: "Bannière", start: "2026-12-01", end: "2027-01-11", href: "/characters/flora", image: "/assets/worldview/worldview-1-6-2.webp", description: "Retour limité de la Myriad de la tenue « The Absolver » de Flora (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18_CALENDAR },
  { id: "new-cosmetics-v18", title: "Nouveaux cosmétiques en boutique (1.8)", category: "Événement", start: "2026-12-01", end: "2027-01-11", href: "/cosmetics", image: "/assets/events/new-cosmetics-v18.webp", description: "En boutique depuis le 1ᵉʳ décembre : les accessoires « Bunny Headpiece », « Lightborne Plume » (dos et taille) et « Toastie », chacun en quatre coloris.", sourceUrl: SRC_V18_SHOP },
  { id: "frightful-grins", title: "Frightful Grins – skin de Katya", category: "Bannière", start: "2026-12-01", end: "2027-01-11", href: "/characters/katya", image: "/assets/events/frightful-grins.webp", description: "Myriad limitée de la version 1.8 : la tenue « Darling Disaster » de Katya, à tisser dans la Myriad ou à échanger en boutique contre des Iridescent Prisms, jusqu'au 11 janvier.", sourceUrl: SRC_V18_FRIGHTFUL },
  { id: "resonant-orisons", title: "Resonant Orisons – rerun skins Lynn & Lady Nifle", category: "Bannière", start: "2026-12-01", end: "2027-01-11", image: "/assets/worldview/worldview-2.webp", description: "Retour limité de la Myriad des skins « Seven-Day Covenant » de Lynn et de Lady Nifle (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "katya-character-story", title: "Katya Character Story", category: "Événement", start: "2026-12-01", end: "2027-01-11", href: "/characters/katya", image: "/assets/events/where-the-whistle-calls.webp", description: "Événement d'histoire de Katya, dans la gare de Bloomfield dont l'ombre cache bien des complots. Prérequis : la quête « The Suspect Emerges » du chapitre Noctoyager (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "into-slumber", title: "Into Slumber", category: "Épreuve", start: "2026-12-01", end: "2027-01-11", image: "/assets/events/into-slumber.webp", description: "Nouveau mode de jeu : explore des Labyrinthes, récupère de l'équipement de Transcendance et essaie de nouveaux builds pour ton équipe. Rang d'épreuve conseillé : 55 ou plus (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "a-fools-farce", title: "A Fool's Farce – connexion", category: "Récompense", start: "2026-12-01", end: "2027-01-11", image: "/assets/worldview/worldview-5.webp", description: "Connecte-toi 7 jours pour réclamer 100 Sabliers prismatiques (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "bards-tome-song-of-bronze", title: "Bard's Tome : Song of Bronze", category: "Récompense", start: "2026-12-01", end: "2027-01-11", image: "/assets/worldview/worldview-8.webp", description: "Passe saisonnier de la version 1.8 : l'édition Collector donne le skin d'arme « Verdant Finale – Pistol » (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "vibrant-strokes-v18", title: "Vibrant Strokes (1.8)", category: "Événement", start: "2026-12-01", end: "2027-01-11", image: "/assets/events/vibrant-strokes-v17.webp", description: "Collectionne les skins désignés pendant l'événement pour gagner des points et débloquer des récompenses (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "treasure-hunt-trials-v18", title: "Treasure Hunt Trials (1.8)", category: "Épreuve", start: "2026-12-01", end: "2027-01-12", image: "/assets/worldview/worldview-1-3-8.webp", description: "Simulation calquée sur l'Incense Proving de Huaxu : franchis les paliers pour des récompenses (clôture le 12 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "bountiful-day-v18-p1", title: "Bountiful Day – Partie 1 (1.8)", category: "Événement", start: "2026-12-10", end: "2026-12-17", image: "/assets/events/bountiful-day.webp", description: "Les commissions du Manuel du Noctoyager sont mieux récompensées 6 fois par jour, avec de nouvelles commissions de Demon Wedges limitées (fin le 17 décembre à 05:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "starry-sojourn-v18", title: "Starry Sojourn – co-op (1.8)", category: "Événement", start: "2026-12-10", end: "2026-12-28", image: "/assets/events/starry-sojourn-v17.webp", description: "Joue en coopération : les récompenses dépendent du temps de jeu cumulé (fin le 28 décembre à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "starry-gleanings-v18", title: "Starry Gleanings II – commissions (1.8)", category: "Événement", start: "2026-12-17", end: "2026-12-28", image: "/assets/worldview/worldview-4.webp", description: "Accomplis des commissions pendant l'événement pour réclamer les récompenses (fin le 28 décembre à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "immersive-theatre-ensemble-v18", title: "Immersive Theatre : Ensemble Act (1.8)", category: "Événement", start: "2026-12-18", end: "2027-01-11", image: "/assets/worldview/worldview-1-4-5.webp", description: "Co-op du théâtre immersif : montez ensemble sur scène et menez la représentation jusqu'à son final (du 18 décembre à 10:00 au 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "unfathomed-zenith", title: "Unfathomed Zenith – arme de calamité", category: "Arme", start: "2026-12-22", end: "2027-01-11", image: "/assets/worldview/worldview-1-6-1.webp", description: "Katana de calamité. Dès le 22 décembre à 10:00 UTC+8, son Blueprint et son Prototype entrent définitivement au Memento du théâtre immersif (rotation jusqu'au 11 janvier à 17:00).", sourceUrl: SRC_V18 },
  { id: "flame-within-iron", title: "Flame Within Iron – lance-grenades", category: "Arme", start: "2026-12-22", end: "2027-01-11", image: "/assets/worldview/worldview-10.webp", description: "Nouveau lance-grenades, permanent dès le 22 décembre à 10:00 UTC+8 (forge ou boutique). Ses Secret Letters se gagnent dans Nocturnal Echoes.", sourceUrl: SRC_V18 },
  { id: "nocturnal-echoes-katya", title: "Nocturnal Echoes : Katya, The Genius's Rhapsody & Flame Within Iron", category: "Événement", start: "2026-12-22", end: "2027-01-11", href: "/characters/katya", image: "/assets/events/immersive-theatre-katya.webp", description: "Dès le 22 décembre à 05:00 UTC+8, les Secret Letters de Katya, de « The Genius's Rhapsody » et de « Flame Within Iron » deviennent les récompenses de défi de Nocturnal Echoes.", sourceUrl: SRC_V18 },
  { id: "secret-letter-shop-su-yi", title: "Secret Letter Shop : Su Yi, Fledgling's Gleam & Dove of Tomorrow", category: "Événement", start: "2026-12-22", end: "2027-01-11", href: "/characters/su-yi", image: "/assets/worldview/worldview-1-3-2.webp", description: "Dès le 22 décembre à 10:00 UTC+8, les Secret Letters de Su Yi, de « Fledgling's Gleam » et de « Dove of Tomorrow » s'échangent en permanence au Secret Letter Shop.", sourceUrl: SRC_V18 },
  { id: "a-star-for-the-moon", title: "A Star for the Moon – skins Fushu & Hilda", category: "Bannière", start: "2026-12-22", end: "2027-02-01", image: "/assets/worldview/worldview-7.webp", description: "Skins de la gamme « Lunar Allure » pour Fushu et Hilda, et d'autres skins pendant l'événement (fin le 1ᵉʳ février à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "bountiful-day-v18-p2", title: "Bountiful Day – Partie 2 (1.8)", category: "Événement", start: "2026-12-24", end: "2026-12-31", image: "/assets/events/bountiful-day.webp", description: "Deuxième fenêtre de bonus sur les commissions du Manuel du Noctoyager (fin le 31 décembre à 05:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "friendly-games-v18", title: "Friendly Games (1.8)", category: "Épreuve", start: "2026-12-24", end: "2027-01-04", image: "/assets/events/friendly-games.webp", description: "Lulu Lunoloot, à terre, propose de régler ça « entre gens civilisés » : relève son petit défi et le butin est à toi (fin le 4 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "phoxhunter-summit-v18", title: "Phoxhunter Summit (1.8)", category: "Épreuve", start: "2026-12-30", end: "2027-01-16", image: "/assets/events/phoxhunter-summit-v17.webp", description: "Épreuve compétitive de fin de version, ouverte après la mise à jour du 30 décembre (clôture le 16 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
  { id: "covenant-of-avian-spirit", title: "Covenant of Avian Spirit", category: "Épreuve", start: "2026-12-31", end: "2027-01-11", image: "/assets/worldview/worldview-1-4-4.webp", description: "Épreuves limitées d'Avian Spirit : atteins le total d'étoiles demandé pour réclamer les récompenses (fin le 11 janvier à 17:00 UTC+8).", sourceUrl: SRC_V18 },
];

/* --------------------------------------------------------------- helpers date */

const DAY_MS = 86_400_000;

/** Une date `AAAA-MM-JJ` est lue comme minuit UTC : les décalages se comptent en
 *  jours entiers, sans souci de fuseau ni d'heure d'été. */
export function addDaysIso(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

export function diffDays(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / DAY_MS);
}

/**
 * Date du jour dans le fuseau du visiteur (`AAAA-MM-JJ`).
 *
 * On lit les champs locaux : `toISOString` donnerait la date UTC, décalée d'un
 * jour le soir ou le matin selon le fuseau.
 */
export function localTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type EventStatus = "past" | "ongoing" | "upcoming";

export function eventStatus(ev: CalendarEvent, todayIso: string): EventStatus {
  if (Date.parse(todayIso) < Date.parse(ev.start)) return "upcoming";
  if (Date.parse(todayIso) > Date.parse(ev.end)) return "past";
  return "ongoing";
}

/* --------------------------------------------------------------- frise : plage */

/** Jours ajoutés de chaque côté au premier rendu (la frise démarre déjà large). */
export const RANGE_PAD_DAYS = 540;
/** Jours ajoutés chaque fois qu'on atteint un bord. */
export const RANGE_EXTEND_DAYS = 365;
/** Marge de préchargement autour de ce qui est visible (en jours). */
export const FETCH_BUFFER_DAYS = 45;
/** Fenêtre d'événements rendue côté serveur au premier affichage (jours avant/après). */
export const INITIAL_WINDOW_BEFORE = 120;
export const INITIAL_WINDOW_AFTER = 240;
/**
 * Largeur mini d'une barre (px), utilisée aussi pour caler les voies. Sur une
 * barre étroite le titre est coupé, mais l'infobulle et la fiche le donnent en
 * entier.
 */
export const MIN_BAR_PX = 28;

/**
 * Pas de graduation selon l'échelle (en jours).
 *
 * Tous les jours dès que le numéro seul tient (environ 20 px), le mois est déjà
 * dans le bandeau du dessus. Pas de pas de 2 : une barre qui finit le 29 butait
 * sur « 30 sept. » sans « 29 » où s'arrêter.
 */
export function tickStepForScale(pxPerDay: number): number {
  if (pxPerDay >= 20) return 1;
  if (pxPerDay >= 9) return 7;
  return 14;
}

export type CalendarTick = { iso: string; offsetDays: number };

/**
 * Graduations entre deux décalages (en jours depuis `rangeStartIso`), sur des
 * multiples absolus de `step` ancrés au lundi : les repères ne bougent pas quand
 * la plage rendue s'étend vers le passé.
 */
export function dayTicks(rangeStartIso: string, fromOffset: number, toOffset: number, step: number): CalendarTick[] {
  const startEpochDay = Math.round(Date.parse(rangeStartIso) / DAY_MS);
  // 1970-01-01 = jeudi ; +4 jours pour ancrer les multiples sur un lundi.
  const align = (epochDay: number) => Math.ceil((epochDay - 4) / step) * step + 4;
  const ticks: CalendarTick[] = [];
  for (let e = align(startEpochDay + fromOffset); e <= startEpochDay + toOffset; e += step) {
    ticks.push({ iso: new Date(e * DAY_MS).toISOString().slice(0, 10), offsetDays: e - startEpochDay });
  }
  return ticks;
}

export type MonthBand = { iso: string; offsetDays: number; days: number };

/** Bandeaux de mois couvrant la plage rendue (le premier est rogné à gauche). */
export function monthBands(rangeStartIso: string, totalDays: number): MonthBand[] {
  const startMs = Date.parse(rangeStartIso);
  const endMs = startMs + totalDays * DAY_MS;
  const first = new Date(startMs);
  let cursor = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1);
  const bands: MonthBand[] = [];
  while (cursor < endMs) {
    const c = new Date(cursor);
    const next = Date.UTC(c.getUTCFullYear(), c.getUTCMonth() + 1, 1);
    const rawOffset = Math.round((cursor - startMs) / DAY_MS);
    const rawDays = Math.round((next - cursor) / DAY_MS);
    const offsetDays = Math.max(0, rawOffset);
    bands.push({ iso: new Date(cursor).toISOString().slice(0, 10), offsetDays, days: rawDays + Math.min(0, rawOffset) });
    cursor = next;
  }
  return bands;
}

/* --------------------------------------------------------------- frise : voies */

export type CalendarBar = {
  id: string;
  title: string;
  category: EventCategory;
  tint: string;
  start: string;
  end: string;
  href?: string;
  image?: string;
  description?: string;
  sourceUrl?: string;
  series?: string;
  status: EventStatus;
  /** Décalage en jours depuis `rangeStartIso` (peut être négatif si l'événement déborde). */
  offsetDays: number;
  /** Durée en jours, bornes incluses (≥ 1). */
  lengthDays: number;
  /** Voie horizontale attribuée par le calage (0 = ligne du haut). */
  lane: number;
};

/**
 * Range les événements en voies : chacun prend la première voie libre à sa date
 * de début (glouton, façon Gantt). Un événement occupe au moins `minSpanDays`
 * pour que deux barres courtes ne se chevauchent pas à l'écran.
 *
 * Tri total (début puis id) : même entrée, même sortie, donc les barres ne
 * changent pas de voie au hasard quand un lot d'événements arrive.
 */
export function layoutBars(
  events: CalendarEvent[],
  rangeStartIso: string,
  todayIso: string,
  minSpanDays: number,
): CalendarBar[] {
  const sorted = [...events].sort((a, b) => (a.start === b.start ? a.id.localeCompare(b.id) : a.start < b.start ? -1 : 1));
  const laneEndOffset: number[] = [];

  return sorted.map((ev) => {
    const offsetDays = diffDays(rangeStartIso, ev.start);
    const lengthDays = Math.max(1, diffDays(ev.start, ev.end) + 1);
    const occupied = Math.max(lengthDays, minSpanDays);
    let lane = laneEndOffset.findIndex((end) => end <= offsetDays);
    if (lane === -1) lane = laneEndOffset.length;
    laneEndOffset[lane] = offsetDays + occupied;
    return {
      id: ev.id,
      title: ev.title,
      category: ev.category,
      tint: CATEGORY_TINT[ev.category],
      start: ev.start,
      end: ev.end,
      href: ev.href,
      image: ev.image,
      description: ev.description,
      sourceUrl: ev.sourceUrl,
      series: ev.series,
      status: eventStatus(ev, todayIso),
      offsetDays,
      lengthDays,
      lane,
    };
  });
}

/** Événements chevauchant `[fromIso, toIso]` (bornes incluses). */
export function eventsInRange(events: CalendarEvent[], fromIso: string, toIso: string): CalendarEvent[] {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  return events.filter((ev) => Date.parse(ev.end) >= from && Date.parse(ev.start) <= to);
}
