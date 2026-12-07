import type { ItemRecord } from "@/lib/items/types";
import potentialsData from "@/data/weapons/calamity-potentials.json";

/**
 * Armes de calamité (Calamity Weapons / `UI_HyperWeapon`), repérées par
 * `WeaponSubType === "Hyper"` dans la table `Weapon`. Détail des données :
 * research_data/docs/RECHERCHE_ARMES_CALAMITE.md.
 */

/** Accent visuel des armes de calamité (crimson-bright du design system). */
export const CALAMITY_ACCENT_HEX = "#b5302a";

export function isCalamityWeapon(item: Pick<ItemRecord, "fields">): boolean {
  return item.fields?.WeaponSubType === "Hyper";
}

type PotentialNodeRef = { id: number; level: number; branch: number };
type PotentialsFile = Record<string, { weaponId: number; nodes: PotentialNodeRef[] }>;

const POTENTIALS = potentialsData as PotentialsFile;

/**
 * Nombre de nœuds de Potentiel (`HyperWeaponSkillTree`) par palier de Fusion de
 * calamité (0 à 5).
 *
 * Calculé depuis l'extraction : une nouvelle arme de calamité est prise en compte
 * sans rien saisir à la main.
 */
export const POTENTIAL_NODE_COUNTS_BY_LEVEL: Record<string, Record<number, number>> = Object.fromEntries(
  Object.entries(POTENTIALS).map(([weaponId, entry]) => {
    const counts: Record<number, number> = {};
    for (const node of entry.nodes) counts[node.level] = (counts[node.level] ?? 0) + 1;
    return [weaponId, counts];
  }),
);

/** Total cumulé de Potentiels connus débloqués jusqu'au palier `level` inclus. */
export function potentialNodesUnlocked(weaponId: string, level: number): number | null {
  const counts = POTENTIAL_NODE_COUNTS_BY_LEVEL[weaponId];
  if (!counts) return null;
  let total = 0;
  for (let current = 0; current <= level; current += 1) {
    total += counts[current] ?? 0;
  }
  return total;
}

/** Vrai si l'arbre de Potentiel de l'arme est connu (sinon on ne l'affiche pas). */
export function hasCalamityPotentialTree(weaponItemId: string): boolean {
  return POTENTIAL_NODE_COUNTS_BY_LEVEL[weaponItemId] !== undefined;
}

/** Total de Potentiels de l'arme (tous paliers), ou null si l'arbre est inconnu. */
export function potentialNodesTotal(weaponId: string): number | null {
  const counts = POTENTIAL_NODE_COUNTS_BY_LEVEL[weaponId];
  if (!counts) return null;
  return Object.values(counts).reduce((sum, n) => sum + n, 0);
}

/**
 * Chemin de Potentiel d'un build : pour chaque palier, dans l'ordre 0 → V, le
 * nœud pris en premier (celui qui ne coûte rien). Les paliers 0 et V n'ont
 * qu'un nœud, le choix se joue sur I à IV. Même forme que `potentialOrder`
 * dans les builds officiels.
 */
function nodesByLevel(weaponItemId: string): Map<number, PotentialNodeRef[]> | null {
  const entry = POTENTIALS[weaponItemId];
  if (!entry) return null;
  const map = new Map<number, PotentialNodeRef[]>();
  for (const node of entry.nodes) {
    const list = map.get(node.level) ?? [];
    list.push(node);
    map.set(node.level, list);
  }
  for (const list of map.values()) list.sort((a, b) => a.branch - b.branch);
  return new Map([...map.entries()].sort(([a], [b]) => a - b));
}

/** Chemin de départ : la première branche à chaque palier. */
export function defaultPotentialOrder(weaponItemId: string): number[] | null {
  const levels = nodesByLevel(weaponItemId);
  if (!levels) return null;
  return [...levels.values()].map((list) => list[0].id);
}

/**
 * Prend `nodeId` comme premier choix de son palier, à la place de l'autre nœud.
 * Sans chemin encore saisi, part du chemin de départ. Un nœud seul sur son
 * palier (0 et V) n'est pas un choix : le chemin reste tel quel.
 */
export function pickPotentialNode(weaponItemId: string, order: number[] | null, nodeId: number): number[] | null {
  const levels = nodesByLevel(weaponItemId);
  if (!levels) return order;
  const siblingList = [...levels.values()].find((list) => list.some((node) => node.id === nodeId));
  if (!siblingList || siblingList.length < 2) return order;
  const base = order && !potentialOrderError(weaponItemId, order) ? order : defaultPotentialOrder(weaponItemId);
  if (!base) return order;
  const siblings = new Set(siblingList.map((node) => node.id));
  return base.map((id) => (siblings.has(id) ? nodeId : id));
}

/**
 * Raison du refus d'un chemin, ou null s'il est valide : un nœud par palier,
 * tous de cet arbre, rangés du palier 0 au palier V.
 */
export function potentialOrderError(weaponItemId: string, order: number[]): string | null {
  const levels = nodesByLevel(weaponItemId);
  if (!levels) return "cette arme n'a pas d'arbre de Potentiel";
  const expected = [...levels.values()];
  if (order.length !== expected.length) {
    return `${order.length} Potentiels pour ${expected.length} paliers`;
  }
  for (let index = 0; index < expected.length; index += 1) {
    if (!expected[index].some((node) => node.id === order[index])) {
      return `le Potentiel ${order[index]} n'est pas au palier ${index} de cette arme`;
    }
  }
  return null;
}

/**
 * Valeur du jeu pour « pas encore programmé » : les tables mettent `99`
 * (`OpenVersion`) et `990` (`ReleaseVersion`) sur le contenu sans date de sortie.
 * Sans ce test, le formatage afficherait une « v9.9 ».
 */
export const UNSCHEDULED_OPEN_VERSION = 99;

/** Vrai quand la version d'ouverture est la sentinelle « non programmé ». */
export function isUnscheduledVersion(openVersion: number | null | undefined): boolean {
  return openVersion === UNSCHEDULED_OPEN_VERSION;
}

/**
 * `14` donne `v1.4`. `null` si la version est absente ou non programmée,
 * l'appelant choisit alors son libellé.
 */
export function formatOpenVersion(value: number | null | undefined): string | null {
  if (value == null || isUnscheduledVersion(value)) return null;
  if (value < 10) return `v${value}`;
  return `v${Math.floor(value / 10)}.${value % 10}`;
}
