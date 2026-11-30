# Numéros de version du site

Chaque entrée du journal (`/changelog`, table `changelog_entries`) porte un numéro
`MAJEUR.MINEUR.CORRECTIF`. Ce numéro décrit le site, pas le jeu : le site en 2.19 et le jeu
en 1.8 n'ont aucun lien, et l'un ne suit jamais l'autre.

## Quel chiffre monter

| Chiffre | Quand | Exemple | Type d'entrée |
| --- | --- | --- | --- |
| Correctif (de 2.16.0 à 2.16.1) | Rien de nouveau à utiliser : un bug corrigé, des données mises à jour (builds revérifiés, calendrier complété, rotation du théâtre), un affichage repris, des pages plus légères | les builds relus sur les fiches publiques | `fix`, `update`, `enhancement`, `security` |
| Mineur (de 2.16.3 à 2.17.0) | Un joueur peut faire quelque chose qu'il ne pouvait pas faire : une page ou un outil nouveau, une fonction nouvelle dans un outil, le contenu d'une nouvelle version du jeu (personnage, armes) | le planificateur de farm | `feature` |
| Majeur (de 2.x à 3.0.0) | Le site change de forme : navigation refaite, comptes obligatoires, adresse du site | 2.0.0 | `feature` |

Le mineur remet le correctif à 0, le majeur remet les deux à 0. Le majeur se décide avec Karim,
jamais seul.

Une mise en ligne qui apporte une nouveauté et trois corrections fait monter le mineur : les
corrections vont dans la liste de la même entrée.

## Les entrées à écrire

- Une entrée par mise en ligne qui change quelque chose de visible pour un joueur. Plusieurs mises
  en ligne du même jour partagent une entrée.
- Ce qui ne se voit pas (hébergement, refactorisation, commentaires, tests) n'a pas d'entrée. Un
  gain qui se sent (une page deux fois plus rapide) en a une.
- L'entrée part avec le code qu'elle décrit, pas avant : la date est celle de la mise en ligne.
- Une fonctionnalité livrée sans entrée est une entrée en retard : la rattraper avec la date de sa
  mise en ligne, au numéro que la règle lui aurait donné.

## Rédaction

Même format que les entrées existantes : un titre, une phrase qui dit ce qui change, puis un point
par changement. On écrit au joueur (« tu »), en nommant ce qu'il voit à l'écran. Aucun nom de site
concurrent, aucun vocabulaire d'extraction de données.

Le français est obligatoire, les six autres langues sont attendues : une entrée publiée en
français seul s'affiche en français partout.
