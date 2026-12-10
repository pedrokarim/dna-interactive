/**
 * Colonne `links` du journal des versions (sources officielles, commits et
 * fichiers du dépôt), en SQL ciblé et rejouable (`IF NOT EXISTS`). Elle arrive
 * à `{}` sur les entrées existantes : rien ne change à l'affichage tant
 * qu'aucun lien n'est saisi en admin.
 *
 * Même raison que `migrate-notifications.mjs` : `drizzle-kit push` est
 * inutilisable sur ces bases. Le fichier d'environnement est OBLIGATOIRE : pas
 * de cible par défaut, pour ne jamais migrer la base partagée par mégarde.
 *
 *   node scripts/migrate-changelog-links.mjs --env .env.development.local   (base Docker locale)
 *
 * En production, la base n'est joignable que depuis le serveur, et la colonne
 * doit exister AVANT le déploiement du code qui la lit :
 *   ssh kagura-prod "docker exec -i shared-postgres psql -U <utilisateur> -d <base>" \
 *     <<< "ALTER TABLE changelog_entries ADD COLUMN IF NOT EXISTS links jsonb NOT NULL DEFAULT '{}'::jsonb;"
 */
import { readFileSync } from "node:fs";
import pg from "pg";

function loadEnvFile(file) {
  if (process.env.DATABASE_URL) return;
  let content;
  try {
    content = readFileSync(file, "utf8");
  } catch {
    throw new Error(`Fichier d'environnement introuvable : ${file}`);
  }
  for (const line of content.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const value = match[2].trim().replace(/^["']|["']$/g, "");
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
}

const STATEMENTS = [`ALTER TABLE changelog_entries ADD COLUMN IF NOT EXISTS links jsonb NOT NULL DEFAULT '{}'::jsonb`];

async function main() {
  const flagIndex = process.argv.indexOf("--env");
  if (flagIndex < 0 || !process.argv[flagIndex + 1]) {
    throw new Error("Préciser la base : --env .env.development.local (locale) ou --env .env.local (partagée).");
  }
  loadEnvFile(process.argv[flagIndex + 1]);
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant.");

  console.log(`Cible : ${url.replace(/:\/\/([^:]+):[^@]*@/, "://$1:***@")}\n`);

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    for (const sql of STATEMENTS) {
      await client.query(sql);
      console.log("  ok —", sql);
    }
    console.log("\nColonne `links` du journal à jour.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
