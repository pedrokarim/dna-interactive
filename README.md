# DNA Interactive

<p align="center">
  <img src="public/assets/images/logo_optimized.png" width="160" alt="DNA Interactive">
</p>

<p align="center">
  Site compagnon de Duet Night Abyss, en ligne sur <a href="https://dna.ascencia.re/">dna.ascencia.re</a>.
</p>

<p align="center">
  <a href="https://nextjs.org/"><img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript"></a>
  <a href="https://tailwindcss.com/"><img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css"></a>
  <a href="https://bun.sh/"><img alt="Bun" src="https://img.shields.io/badge/Bun-1.3-orange?style=for-the-badge&logo=bun"></a>
  <a href="LICENSE"><img alt="Licence MIT" src="https://img.shields.io/badge/Licence-MIT-green?style=for-the-badge"></a>
</p>

DNA Interactive est un site de fan. Il n'a aucun lien avec Pan Studio, qui
développe Duet Night Abyss, ni avec Hero Games, qui l'édite ; les noms, images
et textes du jeu appartiennent à leurs ayants droit. Le site est fait par
[Ascencia](https://ascencia.re/).

## Contenu du site

Le site existe en sept langues : français (par défaut), anglais, allemand,
espagnol, japonais, coréen et chinois traditionnel. Ses données viennent des
fichiers du jeu, mis en forme par les scripts `extract:*` décrits plus bas.

- Carte (`/map`) : les 16 zones du jeu, leurs points d'intérêt par catégorie,
  et une case à cocher pour chaque point trouvé.
- Personnages (`/characters`) : statistiques à chaque niveau, compétences,
  introns et build conseillé.
- Objets (`/items`) : armes, Demon Wedges, Géniemons, ressources, poissons et
  plans de fabrication.
- Builds (`/builder`, `/builds`) : un éditeur de builds à partager et à voter,
  qui lit et écrit le code d'import du jeu.
- Planificateur (`/planner`) : les matériaux à réunir pour monter ses
  personnages et ses armes.
- Calendrier (`/calendar`) : la frise des événements et des bannières de chaque
  version.
- Théâtre immersif (`/theatre`) et Covert Commissions (`/commissions`) : les
  rotations en cours, mises à jour automatiquement.
- Cosmétiques (`/cosmetics`) : tenues, bannières et codes de teinture.
- Comptes : inscription, favoris, notifications (cloche, push, e-mail) et
  journal des versions (`/changelog`).
- Administration (`/admin`) : journal, annonces, calendrier, théâtre, signalements
  de builds et réglages du site (dont la connexion OAuth).

## Lancer le projet en local

Il faut Bun 1.3, Node 22 (les versions de l'image de production) et une base
PostgreSQL.

```bash
git clone https://github.com/pedrokarim/dna-interactive.git
cd dna-interactive
bun install
bun run dev
```

Le site répond ensuite sur `http://localhost:3000`.

Les variables d'environnement se posent dans `.env.local`, qui n'est pas
versionné. `DATABASE_URL` désigne la base et `AUTH_SECRET` signe les sessions.
Les autres clés servent aux e-mails (`SMTP_*`), aux formulaires (reCAPTCHA),
au rafraîchissement des commissions (`CRON_SECRET`, `DISCORD_*`) et aux
statistiques (`NEXT_PUBLIC_SARUTOBI_*`).

Pour la base, `docker-compose.dev.yml` lance un PostgreSQL 18 sur le port 5433.
La procédure, avec la création du schéma, est dans
[`docs/base-de-donnees-locale.md`](docs/base-de-donnees-locale.md) :
`bun run db:push` ne crée rien sur cette base.

## Scripts

```bash
bun run dev           # serveur de développement
bun run build         # build de production
bun run start         # sert le build de production
bun run lint          # ESLint
bun run test:unit     # tests Vitest
bun run storybook     # Storybook, port 6006
bun run map:check     # contrôle la taxonomie des points de carte
```

Les scripts `extract:*:site` régénèrent les JSON de `src/data/` à partir des
fichiers du jeu, rangés dans `research_data/` (hors du dépôt). Les scripts
`seed:*` et `db:migrate:*` remplissent ou mettent à jour les tables du
calendrier, du théâtre, de la carte et du planificateur.

## Arborescence

```
src/
├── app/[locale]/   pages, une route par section (map, characters, items, builder…)
├── app/api/        routes d'API (builds, calendrier, commissions, notifications, admin…)
├── components/     composants ; le design system est dans components/dna/ (Storybook)
├── data/           données du jeu en JSON (cartes, personnages, objets, planificateur…)
├── db/             schéma Drizzle (PostgreSQL)
├── i18n/           configuration next-intl
├── messages/       traductions de l'interface, un fichier par langue
├── lib/            logique par domaine (builds, planner, map, notifications…)
└── auth.ts         Auth.js
docs/               notes de conception et d'exploitation
```

Le site tourne sur Next.js 16 (App Router) et React 19, avec TypeScript,
Tailwind CSS 4, next-intl, Auth.js 5, Drizzle ORM, Jotai et nuqs pour l'état,
Leaflet pour la carte, Storybook 10 et Vitest.

## Déploiement

Le site est auto-hébergé : une image Docker (sortie `standalone` de Next, voir
le [`Dockerfile`](Dockerfile)), servie derrière nginx et Cloudflare.

L'image se construit sur le serveur, pour ménager le quota de GitHub Actions :
les commits portent `[skip ci]`, puis
[`scripts/build-on-server.sh`](scripts/build-on-server.sh), posé à côté de
`compose.prod.yml` et du `.env` de production, prend le relais.
`./build-on-server.sh <sha> --up` clone le dépôt à ce commit, construit l'image
`ghcr.io/pedrokarim/dna-interactive:<sha>` et bascule le conteneur dessus. Le
build lit la base pour les pages pré-rendues : compter une dizaine de minutes et
environ 2 Go de mémoire.

Le workflow [`Image Docker`](.github/workflows/deploy.yml) fait la même chose
sur GitHub, pour tout push sur `main` ou `dev` sans `[skip ci]`, et pousse
l'image sur GHCR. `deploy.sh` la tire ensuite sur le serveur et attend que la
sonde `/api/health` (processus et base) passe au vert ; `deploy.sh <sha>` sert
au retour arrière. Ne jamais lancer `deploy.sh` après un build fait sur le
serveur : il remplacerait l'image locale par celle de GHCR.

Les `NEXT_PUBLIC_*` finissent dans le JavaScript public : ils sont rangés dans
les variables du dépôt GitHub. `DATABASE_URL`, seul secret du build, passe par
un secret BuildKit et n'entre dans aucune couche de l'image. Les secrets d'exécution restent dans le
`.env` du serveur ; Auth.js y exige à la fois `AUTH_URL` et
`AUTH_TRUST_HOST=true`.

Pièges connus :

- nginx doit remplacer `X-Forwarded-For` par l'IP réelle, sans rien y ajouter :
  le code lit la première adresse (votes, limitation de débit) ;
- un fichier de `public/` masque la route du même nom dans `src/app/`
  (`favicon.ico`, `robots.txt`…) : ne pas les doubler ;
- les identifiants OAuth réglés dans l'admin ne sont relus qu'au redémarrage du
  conteneur.

## Statistiques et confidentialité

Les visites sont mesurées par Sarutobi, auto-hébergé, via le paquet
`@ascencia/sarutobi-react` épinglé dans `package.json`. L'initialisation vit
dans `src/lib/analytics.ts` ; `SarutobiAnalytics.tsx` ne fait que l'appeler
depuis la racine cliente.

La clé `st_live_...` est publique et limitée aux domaines déclarés dans
Sarutobi. Sans `NEXT_PUBLIC_SARUTOBI_PROJECT_TOKEN`, rien n'est initialisé,
aucune requête ne part et l'application fonctionne normalement.

`/admin`, `/reset-password` et `/verify-email` ne sont jamais collectés, dans
aucune langue. Le préfixe de langue est retiré du chemin mesuré : avec
`localePrefix: 'always'`, une même page comptait sous sept chemins. La langue
passe dans le contexte du lot et reste lisible sur chaque événement.

La collecte automatique couvre les pages, parcours, sources, appareils, Web
Vitals et erreurs JavaScript expurgées. Les événements métier instrumentés :

| Événement | Où |
| --- | --- |
| `build_started`, `build_published`, `build_publish_failed` | constructeur |
| `build_shared`, `build_voted` | constructeur, fiche perso, hub, détail |
| `favorite_toggled` | objets et personnages |
| `list_filtered` | grilles objets et personnages |
| `signup_completed`, `signup_failed` | inscription |
| `login_completed`, `login_failed` | connexion |
| `code_copied` | codes |
| `map_marker_opened` | carte |

Aucun terme de recherche n'est transmis : `list_filtered` indique qu'une
recherche a eu lieu et le nombre de résultats, pas ce qui a été tapé. Les
valeurs de formulaires, mots de passe, e-mails, pseudos et contenus de builds
ne partent jamais chez Sarutobi ; un compte connecté n'y est rapproché que par
son identifiant interne et son rôle. La politique complète, traduite, est sur
la page Confidentialité du site.

Pour vérifier en local, définir temporairement
`NEXT_PUBLIC_SARUTOBI_ENABLE_LOCAL=true` et
`NEXT_PUBLIC_SARUTOBI_DEBUG=true`, puis contrôler qu'un POST vers
`https://sarutobi.ascencia.re/api/collect` reçoit `202`. Le domaine local ou de
preview doit être autorisé côté Sarutobi.

## Contribuer et nous joindre

Les tickets et les pull requests passent par le dépôt GitHub. Pour le reste :
le [serveur Discord](https://discord.gg/rTd95UpUEb) ou
[contact@ascencia.re](mailto:contact@ascencia.re).

Le site est créé et développé par Ahmed Karim (PedroKarim), du studio
[Ascencia](https://ascencia.re/).

## Licence

MIT, voir [LICENSE](LICENSE).
