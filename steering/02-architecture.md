# 02 — Architecture

## Un dossier par composant : `.astro` + `.scss` + `.ts`

Chaque organism (`Header`, `Tabs`, `ProgrammeSection`, `NutritionSection`, `MetricsSection`) vit dans son propre sous-dossier. Règle historique : les organisms se cachent derrière `src/components/organisms/<Nom>/`, et la convention de nommage est **PascalCase** pour le dossier/fichiers de template, **kebab-case** pour le fichier TypeScript (`tabs.ts` → `/client/tabs.js`).

## Le plugin `vite-plugins/client-bundles.mjs` — pourquoi il existe

Astro ne bundle pas les scripts des composants. Ce plugin transforme chaque module client sous `src/components/**/*.ts` en **ES module autonome** servi sur `/client/<nom>.js` :
- en dev : Vite intercepte `/client/*.js` et compile à la demande ;
- au build : esbuild émet un bundle réel dans `dist/client/`.

Le template référence son bundle avec :
```astro
<script type="module" src="/client/tabs.js"></script>
```

Les scripts `type="module"` sont **différés** (exécutés après parsing du DOM complet), donc chaque module client appelle lui-même son init au niveau du fichier — voir la section pièges dans `05-playbook.md`. Ne jamais ajouter d'import externe (ni même Node builtin) dans un module client : esbuild ne trace rien et le navigateur n'a pas accès à l'écosystème Node.

## Routing / navigation

Tous les panneaux sont rendus d'un seul coup en SSG (`src/pages/index.astro`) ; l'affichage bascule par attribut `hidden` des `<section class="app-section" id="panel-<clé>">`. Le hash de l'URL (`#/nutrition`) restaure l'onglet au chargement.

## Persistance

`src/utils/storage.ts` est le **seul** accès à localStorage (get/set/migrate, clé `pwaFitnessTracker.v1`). Tout le reste de l'app passe par lui. Les types du contrat sont dans `src/types/db.ts` et n'acceptent pas les clés inconnues (`noUncheckedIndexedAccess` oblige).