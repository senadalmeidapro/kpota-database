# Modèle de données Kpota — TypeORM et PostgreSQL

Ce dossier décrit la base de données de Kpota v2. Kpota est conçu comme un logiciel accessible en ligne par abonnement et utilisé par plusieurs traiteurs : chacun dispose de son propre espace et ne peut consulter que ses données. Le modèle couvre les fiches clients et le suivi commercial (CRM, sigle anglais de « Customer Relationship Management », c'est-à-dire gestion de la relation client), l'annuaire public, les prestations événementielles, la caisse du point de vente (POS, sigle anglais de « Point of Sale »), le stock, les paiements, la production, les livraisons, le suivi public, la comptabilité et l'audit. Il comprend 45 tables, leurs index et 105 clés étrangères. Certaines références associent l'identifiant d'une entreprise à celui d'un enregistrement afin d'empêcher qu'une relation ne relie par erreur des données appartenant à deux traiteurs différents.

## Pré-requis

- Node.js 20 ou supérieur
- PostgreSQL 15 ou supérieur
- Variables d'environnement définies depuis `.env.example`

## Installer et compiler

```bash
npm install
npm run build
```

## Formatage

Prettier formate les sources TypeScript, les fichiers JSON et le Markdown du sous-projet :

```bash
npm run format
npm run format:check
```

## Migrations

La synchronisation automatique du schéma est désactivée. En production, le schéma doit être créé et modifié par des migrations versionnées et relues. Après configuration d'une base PostgreSQL de développement :

```bash
npx typeorm-ts-node-commonjs migration:generate src/migrations/InitialSchema -d src/data-source.ts
npm run build
npx typeorm-ts-node-commonjs migration:run -d dist/data-source.js
```

Ne jamais activer `synchronize` sur une base de production. Sauvegarder et tester une restauration avant toute migration destructive.

## Conventions de données

- Toutes les données métier portent `tenant_id`, l'identifiant de l'espace d'un traiteur. Le serveur doit le déterminer à partir de l'utilisateur connecté et de son rattachement à cet espace, jamais à partir des données envoyées par le navigateur ou l'application.
- Les prix et montants sont stockés sous forme d'entiers en unité monétaire mineure. En base, le type `BIGINT` permet de représenter de grands entiers ; la devise par défaut est le franc CFA de l'Union économique et monétaire ouest-africaine (code international XOF). TypeORM et le pilote PostgreSQL les exposent comme chaînes de caractères afin d'éviter les pertes de précision des nombres JavaScript.
- Les quantités utilisent `NUMERIC`, pas des flottants JavaScript.
- Les paiements, mouvements de stock, notifications des prestataires et journaux d'audit ne sont pas modifiés ni supprimés après leur création au niveau métier. Une correction financière crée une nouvelle écriture qui compense l'écriture précédente.
- Seule l'empreinte cryptographique d'un jeton de suivi ou de renouvellement de session est stockée, jamais le jeton utilisable lui-même.
- `synchronize: false` est imposé dans la configuration de production.

Les relations, références composites, index uniques et contraintes de validation sont déclarés dans les entités. La couche applicative doit aussi garantir qu'une confirmation de commande ou une vente en caisse est réalisée dans une transaction, vérifier l'authenticité des notifications automatiques reçues des prestataires de paiement, filtrer chaque requête selon l'espace du traiteur connecté, limiter la durée de conservation des positions de livraison, respecter les consentements de contact et contrôler les changements d'état.

## Passage en production

Une migration initiale n'est pas générée dans ce dépôt, car sa génération TypeORM compare les entités à une base PostgreSQL de développement configurée. Avant tout déploiement, créer cette base vide, générer la migration initiale avec la commande ci-dessus, relire son SQL, la versionner, puis vérifier `migration:run` et une restauration de sauvegarde en environnement de préproduction. Les migrations suivantes doivent aussi être générées, relues et versionnées. La base de production ne doit jamais être créée ou modifiée par `synchronize`.
