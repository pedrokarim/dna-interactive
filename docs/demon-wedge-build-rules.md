# Demon Wedges — mémo de règles pour builds cohérents

**Date :** 2026-06-18
**Objectif :** garder une référence exploitable pour créer, valider, importer et relire des builds Duet Night Abyss sans mettre des Demon Wedges incohérents.

## 1. Ce qu'est un Demon Wedge

Les Demon Wedges sont des équipements de build qui donnent des bonus aux personnages ou aux armes. Ils ne forment pas un seul pool universel :

- **Character Demon Wedges** : équipables sur un personnage.
- **Weapon Demon Wedges** : équipables sur une arme.

Un build sérieux doit donc toujours vérifier que le Wedge choisi correspond bien au support ciblé. Un Wedge prévu pour arme ne doit pas être traité comme un Wedge de personnage, et inversement.

### La règle d'éligibilité : `typeCompatibility.applicationType`

Un seul champ décide de ce sur quoi une pièce peut se poser :

| Type | Nb | Support autorisé |
| --- | --- | --- |
| `1` | 302 | **Personnage**, tous éléments (universel) |
| `11`–`16` | 238 | **Personnage d'un seul élément** — 11 Ombre · 12 Eau · 13 Feu · 14 Foudre · 15 Vent · 16 Lumière |
| `2`, `21`–`23`, `101`–`106` | 96 | **Arme de mêlée** |
| `3`, `31`–`35` | 91 | **Arme à distance** |
| `4`, `41`–`43` | 47 | Arme de mêlée **de consonance** (Ultra) |
| `5`, `51`–`53` | 41 | Arme à distance **de consonance** (Ultra) |
| = un `charId` | 1 | **Un personnage précis et lui seul** |

⚠️ Le dernier cas est un vrai piège : quand `applicationType` vaut un `charId`, la pièce est
**exclusive à ce personnage**. Aujourd'hui il n'y en a qu'une —
`Fengshi Type Ⅲ・Tracking Mode` (`mods-150401`), `applicationType = 1504` = **Su Yi**.
Tout personnage à pièce signature suivra ce schéma : ne jamais la proposer ailleurs.

### Combien de pièces, selon le support

| | Personnage | Arme normale | Arme de consonance |
| --- | --- | --- | --- |
| Emplacements | **8 + 1 centre** | **8**, pas de centre | **4**, pas de centre |
| Ouverts au départ | 4 | 4 | les 4 |
| Ouverture du reste | ascensions 1, 3, 4, 5 — centre à 2 | paliers 1, 2, 3, 4 | — |
| Piste imposée par la case | non (`-1`) | non (`-1`) | non (`-1`) |
| Cumul possible | `Covenanter's` à +5 | aucun | aucun |

Sources : `ModSlot` / `ModSlotUnlock` dans `Char_decompiled.lua` (9 entrées, identique pour
les 33 personnages), `Weapon_decompiled.lua` (8 entrées, 68 armes) et
`UWeapon_decompiled.lua` (4 entrées, 14 armes de consonance).

**Le centre n'existe que sur le personnage.** Un build d'arme n'a jamais de `centerItemId`.

## 2. Anatomie d'un build Demon Wedge

Dans notre modèle de build personnage, on manipule :

- **8 slots extérieurs** : les Demon Wedges principaux du personnage.
- **1 slot central** : le Wedge central, qui n'est pas un slot normal.
- **Un ajustement de track/polarité par slot** : stocké via `track` quand le build force une piste différente.
- **Une affinité/élément de build** : stockée dans `demonWedges.affinity`.

Le format applicatif est volontairement basé sur des IDs :

```json
{
  "demonWedges": {
    "slots": [
      { "position": 1, "itemId": "mods-51724", "track": 4 }
    ],
    "centerItemId": "mods-51746",
    "affinity": "Fire"
  }
}
```

Les positions extérieures sont **1 à 8**. Une position ne doit pas être dupliquée.

## 3. Règle importante du slot central

Le slot central n'accepte **pas n'importe quel Demon Wedge**.

Le centre sert d'ancre/condition de build. Ce sont les Wedges de type Quetzalcoatl
(`Feathered Serpent's`), et il en existe **deux tiers, tous deux valides** :

- **3★ génériques** (`mods-315xx`) : sans élément — Vigilance, Essor, Soutien, Esquive,
  Tumulte, Vrille, Rupture, Inflexible, Guérison, Roc, Ignition. Ce sont ceux que les
  guides publics recommandent sur les builds de progression, et plusieurs personnages les
  gardent en endgame.
- **4★/5★ élémentaires** : chaque élément expose **exactement deux** centres, un par
  polarité. Voir la table dans `src/lib/community-builds/center-wedges.ts`.

Plusieurs descriptions de ces Wedges centraux activent un effet seulement si une condition
est remplie, par exemple :

- avoir au moins 4 Demon Wedges d'une certaine affinité/polarité ;
- ou avoir tous les Demon Wedges équipés différents.

⚠️ Ces conditions ne sont **pas exposées dans nos données** (`passiveEffectsDescription`
est vide pour tous les centres) : elles viennent de l'observation en jeu. Ne pas les
affirmer comme certaines dans une note de build.

**Conséquence pratique :**

- Un Wedge extérieur de stat ou d'effet classique ne doit jamais être importé, exporté ou publié comme centre.
- Le builder filtre le picker du centre sur les IDs autorisés.
- La validation serveur refuse aussi un `centerItemId` qui n'est pas dans cette liste.

Liste technique actuelle : `CENTER_DEMON_WEDGE_ITEM_IDS` dans `src/lib/community-builds/center-wedges.ts` — **35 IDs** (11 génériques + 24 élémentaires).

> **Correction du 2026-08-11.** Ce mémo affirmait que les entrées `Pouvoir` n'étaient pas
> des centres valides. C'était faux : `Pouvoir` (EN « Spectrum ») est simplement le second
> centre de Fire et de Thunder, au même titre qu'`Éternité` ou `Vigueur` ailleurs. La liste
> ne contenait que 20 IDs et **refusait des builds légitimes**, y compris des builds livrés
> dans l'app. Les 4 `Pouvoir` et les 11 génériques 3★ ont été ajoutés.

## 3 bis. Règle de cumul : une seule famille est empilable

**On ne peut pas équiper deux fois le même Demon Wedge**, sauf s'il porte explicitement
cette clause dans `translations.<lang>.passiveEffectsDescription` :

> « Once upgraded to +#1, this Demon Wedge can be equipped in multiples. »
> (FR : « Une fois amélioré à +#1, ce Sceau démoniaque peut être équipé en plusieurs exemplaires. »)

Dans le catalogue actuel : **64 mods sur 829** portent cette clause, et ils appartiennent
**tous à la famille `Covenanter's`**. Toutes les autres familles — Typhon's, Griffin's,
Siren's, Bahamut's, Ifrit's, Summanus's, Hastur's, Helios's, Arbiter's, Phoenix's,
Sphinx's, Changeling's, Feathered Serpent's — sont **unique-only**.

Le doublon suppose la pièce montée **+5**. Un build qui empile doit donc le signaler.

**Wedges d'arme : aucun n'est empilable.** 0 des 288 wedges d'arme (Cerberus's, Lilith's,
Eldritch *, Fenrir's, Fafnir's, Pan's, Barbatos's) ne porte la clause. Deux fois la même
pièce sur une arme est donc **toujours** illégal.

Comment vérifier la liste :

```bash
node -e "
const m=require('./src/data/items/mods.items.json');
const s=m.filter(x=>/equipped in multiples/i.test(x.translations?.EN?.passiveEffectsDescription||''));
console.log(s.length, [...new Set(s.map(x=>x.translations.EN.demonWedgeName))]);
"
```

⚠️ **Limite actuelle de la validation** : `validateBuildReferences` ne vérifie que
l'unicité des **positions**, pas celle des `itemId`. Un doublon illégal passe donc encore
la validation serveur.

## 3 ter. Piège d'affichage : les icônes ne distinguent pas les Wedges

**828 mods sur 829 partagent leur icône** — 56 fichiers seulement pour tout le catalogue
(`T_Mod_Phoenix01.png` sert à 136 mods différents). Deux Wedges d'une même famille sont
donc **visuellement identiques** dans le builder.

Conséquence : un build qui « a l'air » de contenir deux fois la même pièce contient
probablement deux pièces différentes de la même famille. Toujours vérifier par `itemId`,
jamais à l'œil.

Cette liste doit être mise à jour si le catalogue révèle de nouveaux Wedges centraux valides.

## 4. Tolérance — chiffres réels

Chaque Demon Wedge a un coût (`tolerance.valuesByLevel`, +1 par niveau d'amélioration).
Chaque personnage a une **limite** : l'attribut `ModVolume`.

**Valeurs extraites de `LevelUp_decompiled.lua`** (courbe par niveau) :

> **limite = 19 + niveau** → **100 au niveau 80** (niveau max des personnages).

C'est ce qui explique le « /100 » affiché par les guides publics.

**Formule de coût — hypothèse NON validée.** Les rapports ÷2 / ×1,5 viennent des guides,
mais aucun modèle testé ne reproduit les totaux publiés :

| Build | Publié | Notre somme brute | Après ajustements |
| --- | --- | --- | --- |
| Su Yi | 149 | 129 | 84 |
| Randy | 152 | 134 | 92 |
| Camilla | 126 | 104 | 58 |
| Punitive Inferno (arme) | 98 | 90 | 68 |

> **Correction.** Ce mémo affirmait la formule « validée » parce qu'un build se recalculait
> à 126. C'était une erreur d'attribution : le 126 publié est celui de **Camilla** (dont la
> somme brute vaut 104), et le 126 que j'avais calculé était celui d'un brouillon **Hilda**.
> Deux builds différents, coïncidence de chiffres.

Piste non explorée : le centre monte le plafond (« Sidestep +5 increases the character's
max Tolerance »), donc la limite n'est pas figée à 100 et le total affiché ne se lit
peut-être pas comme une simple somme. Ne pas présenter un coût calculé comme certain.

Rapports retenus (à confirmer) :

- piste du slot **alignée** sur la polarité de la pièce → coût **÷ 2** (arrondi au sup.) ;
- piste **non alignée** → coût **× 1,5** ;
- piste non renseignée → coût brut.

L'alignement des pistes n'est donc pas un détail : il fait passer un build de ~160 à ~90.
Un build dont les `track` sont laissés à `null` sera presque toujours hors limite.

**Disposition des cases** (`Char_decompiled.lua`) — identique pour les 33 personnages :

- `ModSlot = [-1 ×9]` : **aucune piste n'est imposée par la case**, le joueur est libre.
- `ModSlotUnlock = [0,0,0,0,1,3,4,5,2]` : 9 emplacements (8 + centre) ; 4 disponibles
  d'emblée, les autres s'ouvrent aux ascensions 1, 3, 4, 5, et le centre à l'ascension 2.

**Décision (2026-08-11) : on n'extrait PAS ces données.** La limite de tolérance est
dynamique — elle dépend du niveau du personnage — et le site expose déjà un sélecteur de
niveau côté lecteur (`CharacterDetailClient`, `ItemDetailClient`, via `levelup-curves`).
Un build est une **proposition** : c'est au joueur d'ajuster son niveau, pas à nous de
figer un plafond dans la donnée de build. `characters.json` n'expose donc que
atk/def/hp/es/sp, et c'est volontaire.

Ce qu'il faut retenir en pratique quand on écrit un build :

- se caler sur la limite du **niveau 80 (= 100)**, qui est le cas de référence ;
- **toujours renseigner les `track`** : un slot laissé à `null` coûte le prix brut au lieu
  de la moitié, et suffit à faire passer un build de ~90 à ~160.

Note : les références `T.RT_n` des Lua sont stockées **non résolues** dans nos JSON (ex.
`fields.ApplySlot: "T.RT_2"`). Elles restent utilisables comme discriminant, mais leur
valeur réelle est un tableau qu'il faut aller lire dans le fichier Lua d'origine — et la
table `T` est **locale à chaque fichier** (le `T.RT_2` de `Char` n'est pas celui de `Mod`).

## 5. Track / polarité

Les slots ont une piste, et les Demon Wedges ont aussi une piste/polarité.

Règle observée :

- si le Wedge correspond à la piste du slot, le coût de tolérance est réduit ;
- si le Wedge ne correspond pas, le coût augmente ;
- des **Track-Shift Modules** permettent de modifier la piste d'un Demon Wedge ;
- les modules de personnage et d'arme ne sont pas interchangeables.

### Ce que `track` veut dire exactement

`track` ne décrit **pas** la piste du slot. Il signale qu'un **Track-Shift Module est posé
sur cette case**, et donne la piste obtenue.

| Valeur | Sens | Coût pour le joueur |
| --- | --- | --- |
| `null` | **aucun module posé** — la pièce n'a pas besoin d'être ajustée | rien |
| = polarité du Wedge | un module ramène la piste sur la polarité | 1 module, coût de tolérance ÷ 2 |
| ≠ polarité du Wedge | **erreur de saisie** | 1 module gaspillé, coût × 1,5 |

⚠️ **Ne JAMAIS « compléter » les `track` à null en y recopiant la polarité** : ça
déclarerait un module posé sur chaque case et rendrait le build bien plus cher qu'il ne
l'est.

⚠️ **Mais `null` est ambigu chez nous** : il vaut soit « aucun module nécessaire », soit
« non documenté ». On ne peut pas distinguer les deux. Contrôle : la source annonce **8**
modules pour le build endgame de Rebecca, notre fiche n'en porte que **2** ; même écart sur
Fushu. Sur 37 builds, **17 n'ont aucune piste renseignée** — ce n'est pas crédible comme
« aucun n'en a besoin ». Ne pas affirmer qu'un build sans piste n'exige aucun module.

**Quand les pistes sont documentées, leur nombre = le nombre de Track-Shift Modules
exigés.** Exact sur les trois builds vérifiés — mais l'échantillon est partiel, et deux
autres builds montrent au contraire un sous-comptage (voir plus bas) :

| Build | Publié | Nos données |
| --- | --- | --- |
| Su Yi | « Track-Shift Module Required: 5 » | 5 pistes |
| Randy | 4 | 4 pistes |
| Punitive Inferno (arme) | « requires 2 Track-Shift Modules » | 2 pistes |

Les guides marquent d'un ✖︎ les cases sans besoin d'ajustement : c'est notre `null`.
La case du centre porte toujours un ✖︎ : le centre n'a pas de piste.

### Deux formats de tableau coexistent (relevé le 2026-09-24)

Les fiches publiques n'affichent pas toutes le même marqueur, et la différence
change la lecture :

| Format | Marqueur sur les 8 cases | Case du centre | Exemples |
| --- | --- | --- | --- |
| **Couronne** | un symbole unique, identique quelle que soit la pièce | ✖︎ | Hilda, Lynn, Camilla, Hellfire, Lisbell |
| **Polarités** | le glyphe de la piste obtenue (flamme, croissant, losange, cercle) | le glyphe **de la polarité du centre** | Ada, Rhythm |

Dans le format couronne la lecture est binaire. Dans le format polarités, la forme
renseigne en plus la piste obtenue.

### Le centre EST ajustable (établi en jeu le 2026-09-24)

**Le centre reçoit un Track-Shift Module comme n'importe quelle autre case.** C'est le
**slot 09** dans l'écran d'armurerie, et le jeu y propose « Module de transfert
d'affinité → Appliquer » exactement comme sur les huit autres.

Lecture du badge en jeu, sur chaque case centre compris :

| Élément du badge | Sens |
| --- | --- |
| Nombre | coût de tolérance de la case |
| Glyphe | la piste courante (flamme 1, croissant 2, losange 3, cercle 4) |
| **Couronne** | **un module est appliqué** |
| Badge vert | coût réduit, donc piste alignée |
| Badge blanc | coût plein, donc pas de module |

**Erreur à ne pas refaire.** On a un temps conclu l'inverse, en montrant que le glyphe
du centre égale la polarité de sa pièce et en en déduisant qu'il était purement
informatif. Le raisonnement ne tient pas : un `track` vaut **toujours** la polarité de
la pièce, donc un centre ajusté affiche exactement le même glyphe qu'un centre
informatif. Le test ne pouvait pas départager les deux hypothèses.

Conséquence : sur les tableaux publics au format polarités, **un glyphe dans la case du
centre signale bien un module**, et le compteur a raison de l'additionner.

⚠️ **Le compteur reste faillible** : sur Lisbell (format couronne, centre à ✖︎) il
annonce 6 alors que le tableau ne porte que 5 couronnes. **C'est le tableau qui fait
foi**, lu case par case sur une capture. Le compteur sert à éveiller le soupçon quand
il diverge.

⚠️ **La lecture automatique du DOM rate des cases**, et le tableau peut être replié
dans un accordéon dont l'intitulé varie (« Track Adjustment Slots » ou « Track
Adjustments for Demon Wedge Slots »).

Piège de lecture : les colonnes ne suivent pas l'ordre des slots, mais
`Slot 1 | Slot 3 | Core | Slot 4 | Slot 2` puis `Slot 5 | Slot 7 | Slot 8 | Slot 6`.

### Affichage chez nous

La carte porte la polarité du Wedge en haut à droite (toujours), et **l'icône du
Track-Shift Module** en bas à gauche, seulement si `track` est renseigné
(`QuickBuildModal`, `CharacterDetailClient`, `_wedge`).

Ce marqueur est le **cinquième symbole** du jeu d'icônes de pistes
(`/assets/ui/tracks/`), aux côtés des quatre polarités — même plaque arrondie,
mêmes 220 px. Constante : `TRACK_SHIFT_ICON` (`src/lib/characters/builds.ts`).

| Fichier | Rôle |
| --- | --- |
| `track-assault.png` · `track-healing.png` · `track-ability.png` · `track-specialisation.png` | les 4 polarités, 1 à 4 |
| `track-shift.png` | un module est posé sur la case |

⚠️ **Deux pièges d'asset, tous deux commis :**

1. **Ne pas réutiliser `getTrackIcon(slot.track)` pour ce badge.** Comme un `track`
   renseigné vaut toujours la polarité de la pièce, la carte afficherait deux fois le
   même glyphe.
2. **Ne pas prendre l'icône d'inventaire de l'objet** `resources-201`
   (`T_Resource_PolarityStyle.png`). C'est bien le Track-Shift Module, mais c'est une
   illustration isométrique — à 12 px elle n'est qu'une tache brune.

⚠️ **`T_Armory_Polarity01-04` ne sont pas les icônes de polarité des Wedges.** Ce sont
des glyphes runiques (R, Λ, Y, double chevron) qui relèvent d'un autre affichage. Les
symboles justes sont bien ceux de `/assets/ui/tracks/`.

⚠️ **Quand `track` est renseigné, il doit être égal à la polarité du Wedge posé** (`affinity.id`).
Un `track` qui diffère n'est pas « un build qui suppose un ajustement » : c'est une
configuration strictement perdante, puisque le coût passe de **÷ 2** à **× 1,5**. Le
Track-Shift Module sert justement à ramener la piste sur la polarité de la pièce, pas
à l'en écarter. Un désalignement est donc toujours une erreur de saisie.

Piège observé : en remplaçant la pièce d'un slot sans recalculer son `track`, on laisse
la piste de l'ancienne pièce — les deux badges affichés sur la carte (polarité en haut
à droite, piste ajustée en bas à gauche) ne correspondent alors plus. C'est visible à
l'œil sur la fiche.

Contrôle :

```bash
node -e "
const fs=require('fs'),M=new Map(require('./src/data/items/mods.items.json').map(m=>[m.id,m]));
for(const f of fs.readdirSync('src/data/characters/builds').filter(x=>x.endsWith('.json')))
 for(const b of JSON.parse(fs.readFileSync('src/data/characters/builds/'+f,'utf8')))
  for(const s of b.demonWedges.slots)
   if(s.track!=null && s.track!==M.get(s.itemId)?.affinity?.id) console.log(f,'p'+s.position);
"
```

## 6. Méthode pour créer un build cohérent

1. Choisir le personnage et son élément actif.
2. Identifier son rôle : DPS, support, survie, application élémentaire, buff, etc.
3. Choisir les armes melee/ranged compatibles avec le rôle.
4. Choisir le Wedge central parmi les centres valides uniquement.
5. Construire les 8 Wedges extérieurs autour de la condition du centre.
6. Respecter les pistes/polarités quand possible pour limiter la tolérance.
7. Éviter les duplications sans raison : si un effet exige des Wedges différents, ne pas dupliquer.
8. Ajouter les Geniemons et priorités de stats en cohérence avec le rôle.
9. Vérifier les consonances d'arme séparément : ce ne sont pas les mêmes slots que les Demon Wedges personnage.

## 7. Import / export

Le builder accepte seulement :

- JSON ;
- XML.

Un import doit être rejeté si :

- le schéma n'est pas `dna.community-build` ;
- la version n'est pas supportée ;
- le fichier est trop gros pour un build ;
- le personnage, les armes, les Wedges ou les Geniemons n'existent pas dans le catalogue local ;
- l'élément ne correspond pas au personnage ;
- deux Demon Wedges utilisent la même position ;
- le centre n'est pas un Wedge central autorisé.

Le XML contient le même payload validé que le JSON. Le XML n'est pas un format libre pour injecter une autre structure.

### Code communautaire du jeu

Le jeu sait copier un ensemble en code (« ••• », puis « Copier le code communautaire ») et le
relire (« Importer un ensemble »). Le site lit et écrit le même code :
`src/lib/community-builds/game-code.ts`, tests sur trois codes copiés en jeu.

Format (`ModModel_CopyModeComp.lua`, `CreateModSuitCopyCode`) : une lettre (`C` personnage,
`W` arme, `U` arme de consonance), l'ID de la cible en 4 caractères base 36, puis 4
caractères base 36 par case dans l'ordre des cases du jeu, `0000` pour une case vide. Le
personnage a 9 cases, la 9e est le centre. Le code ne porte ni niveau, ni piste, ni affinité.

**Nos positions ne sont pas les numéros de case du jeu.** Le jeu numérote sa rangée du haut
1, 3, (centre), 4, 2 et celle du bas 5, 7, 8, 6 (les numéros 01 à 08 sont visibles sur
`public/assets/guides/mods/trackShiftApply.webp`). Nos positions vont de gauche à droite :

| Case du jeu | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Position chez nous | 1 | 4 | 2 | 3 | 5 | 8 | 6 | 7 | centre |

Le `charId` du code est celui de l'élément joué : les protagonistes en ont un par élément
(`gameCharIds` dans les options du builder).

En jeu, l'import n'est accepté que sur le même personnage ou la même arme, et il pose les
exemplaires de l'inventaire du joueur en suivant les pistes de ses cases
(`ModController:LaunchAutoEquipMod`). Les codes `U` ne sont pas encore lus : aucun exemple
copié en jeu pour vérifier l'ordre des 4 cases.

## 8. Sources consultées

- Game8 — How to Equip Demon Wedges : https://game8.co/games/Duet-Night-Abyss/archives/561636
- Game8 — Track-Shift Modules : https://game8.co/games/Duet-Night-Abyss/archives/563663
- Game8 — List of All Demon Wedges : https://game8.co/games/Duet-Night-Abyss/archives/557228
- Boarhat — Build Planner DNA : https://boarhat.gg/games/duet-night-abyss/tools/build-planner/
- Steam Community — discussion de build/mods : https://steamcommunity.com/app/3950020/discussions/0/597415740309653916/

## 9. Points encore à améliorer dans l'app

- Ajouter un calcul de tolérance complet si les valeurs sont exposées proprement dans les données.
- Afficher plus explicitement la compatibilité track/polarité dans le builder.
- Séparer visuellement les Wedges centraux du reste du catalogue dans l'admin/catalogue.
- Ajouter une commande de vérification de builds qui audite tous les fichiers statiques et tous les builds publiés en base.
