# PWA Fitness Tracker

Suivi de musculation hors-ligne : programme (charges/reps pré-remplies), nutrition (protéines + aliments rapides), métriques (tour max, poids, scans InBody).

## Stack

Astro 5 (SSG) · SCSS (`lang="scss"` globalement via `styles/main.scss`) · TypeScript strict (`tsc --noEmit`, stylelint) · @vite-pwa/astro.

Pas de backend : les données vivent dans `localStorage` (clé `pwaFitnessTracker.v1`). Aucune donnée ne sort du poste aujourd'hui, mis à part l'export CSV des scans InBody (`ScanHistory`, panneau Métriques). Il n'existe **aucun chemin d'import** au runtime : la seule façon de changer les données de référence est d'éditer `src/data/*.json` et de rebuild.

## Structure

```
src/
  components/
    atoms/            # Badge, Button, Card, Field, Label, Logo, SectionLabel (props uniquement)
    molecules/        # CustomFoodForm, Deload, EvolutionChart, FoodLibrary, MetricForm,
                      # NutritionChart, NutritionLog, NutritionTarget, ScanHistory
    organisms/        # Header, Tabs, ProgrammeSection, Nutrition, Metrics
      ProgrammeSection/
        styles/_*.scss            # sous-parties SCSS du plus gros bloc
  data/                           # programme.json, foods.json, scans.json (édités à la main)
  layouts/Layout.astro            # bootstrap thème avant paint + <slot />
  pages/index.astro               # lit src/data/* au build et passe en props aux trois organisms
  styles/                         # _variables, _mixins, _themes, _base, main.scss
  types/                          # db.ts (contrat persisté), index.ts, training.ts, ui.ts
  utils/                          # storage.ts, dom.ts, dates.ts, events.ts, canvas.ts
```

Chaque molecule embarque son propre `.ts` : c'est un bloc `<script type="module">` autonome, donc aucun module ne peut `import` un autre — la communication entre eux passe par des événements DOM typés (`forge:*`, voir `utils/events.ts`).

## Démarrer

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # génère dist/ (précaché par le service worker)
npm run test       # astro build puis node --test tests/ (22 tests unitaires)
npm run verify     # filet minimal avant livraison : test + tsc strict + stylelint
npm run preview    # sert dist/ sur 127.0.0.1:4322
```

`npm run check` (`astro check`) échoue dans cet environnement avec `ERR_REQUIRE_ESM` depuis `@astrojs/language-server` ; utilisez `tsc --noEmit` seul, ou `npm run verify` qui le fait déjà `[EXISTANT]`. Node n'est pas sur le PATH : préfixer les commandes du répertoire `.toolchain`.

## Déployer sur Vercel

1. Poussez le repo sur GitHub (le projet vit dans `forge/` ; `dist/` et `node_modules/` sont ignorés).
2. Sur [vercel.com](https://vercel.com) → **Add New Project** → importez le repo GitHub. Vercel détecte Astro : framework *Astro*, commande de build par défaut, sortie `dist/`. Aucune configuration supplémentaire nécessaire (pas de serveur, tout est statique).
3. C'est tout — chaque push sur la branche principale redéploie automatiquement.

Notes : le service worker (`/sw.js`) et le manifest (`public/manifest.webmanifest`) sont référencés par chemins relatifs, donc compatibles avec n'importe quel domaine Vercel (y compris `*.vercel.app`). Le PWA ne s'active que sur HTTPS ou localhost — Vercel sert toujours en HTTPS, rien à configurer.

## Documentation opérationnelle

Une base de connaissances documente le projet pour les IA qui interviennent dessus : `.agents/knowledge/index.md` est son point d'entrée — architecture, modèle de données, conventions BEM/SCSS et TypeScript, règles métier par domaine (entraînement, programmes, nutrition, mesures corporelles) et procédures (développement de feature, fix de bug, revue de code). À lire avant toute modification ; `npm run verify` est le filet minimal avant livraison.

Les décisions techniques encore ouvertes y sont listées explicitement (backend, base de données, stratégie de stockage, bibliothèque de graphiques, synchronisation, coaching IA) : aucune ne doit être implémentée comme si elle était déjà choisie.

## Notes

- Thème : `data-theme` sur `<html>`, défini avant paint par le bootstrap inline du Layout ; aucune variable littérale n'est passée à `rgba()`/`darken()` (tout passe par les alias `var(--token)`).
- Le JS runtime de chaque organism est un bloc `<script type="module">` autonome : pas de framework island ici, donc pas de bundler Vite pour ces scripts ; la partie build TS reste couverte par `tsc --noEmit` et `stylelint`, via `npm run verify`.
- Les données sont des JSON édités à la main dans `src/data/` (pas de scraper : ce n'est pas un site d'actu).
