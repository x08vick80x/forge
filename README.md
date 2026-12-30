# PWA Fitness Tracker

Suivi de musculation hors-ligne : programme (charges/reps pré-remplies), nutrition (protéines + aliments rapides), métriques (tour max, poids, scans InBody).

## Stack

Astro 5 (SSG) · SCSS (`lang="scss"` globalement via `styles/main.scss`) · TypeScript strict (`astro check` + `tsc --noEmit`) · @vite-pwa/astro.

Pas de backend : les données vivent dans `localStorage` (clé `pwaFitnessTracker.v1`). Export/import JSON et CSV des scans à tout moment depuis le header.

## Structure

```
src/
  components/
    atoms/Badge/                  # presentational, props uniquement
    organisms/
      Header/                     # export/import + bascule de thème
      Tabs/                       # Programme / Nutrition / Métriques
      ProgrammeSection/           # programme du jour, dernière charge
      NutritionSection/           # cibles, aliments rapides, graphique semaine
      MetricsSection/             # déload, courbes mesures, scans InBody
  data/                           # programme.json, foods.json, scans.json (édités à la main)
  layouts/Layout.astro            # bootstrap thème avant paint + <slot />
  pages/index.astro               # lit src/data/* au build et passe en props
  styles/                         # _variables, _mixins, _themes, _base, main.scss
```

## Démarrer

```bash
npm install
npm run dev        # http://localhost:4321
npm run check      # astro check + tsc --noEmit
npm run build      # génère dist/ (précaché par le service worker)
npm run preview    # sert dist/
```

## Déployer sur Vercel

1. Poussez le repo sur GitHub (le projet vit dans `forge/` ; `dist/` et `node_modules/` sont ignorés).
2. Sur [vercel.com](https://vercel.com) → **Add New Project** → importez le repo GitHub. Vercel détecte Astro : framework *Astro*, commande de build par défaut, sortie `dist/`. Aucune configuration supplémentaire nécessaire (pas de serveur, tout est statique).
3. C'est tout — chaque push sur la branche principale redéploie automatiquement.

Notes : le service worker (`/sw.js`) et le manifest (`public/manifest.webmanifest`) sont référencés par chemins relatifs, donc compatibles avec n'importe quel domaine Vercel (y compris `*.vercel.app`). Le PWA ne s'active que sur HTTPS ou localhost — Vercel sert toujours en HTTPS, rien à configurer.

## Documentation opérationnelle

Un corpus de connaissance (`steering/`) documente le projet pour les humains **et** les IA qui interviennent dessus : projet, architecture (astro/scss/ts + plugin client-bundles), conventions BEM/TS strictes, suite de tests unitaires et playbook avec les pièges connus. À lire avant toute modification ; `npm run verify` est le filet minimal avant livraison.

## Notes

- Thème : `data-theme` sur `<html>`, défini avant paint par le bootstrap inline du Layout ; aucune variable littérale n'est passée à `rgba()`/`darken()` (tout passe par les alias `var(--token)`).
- Le JS runtime de chaque organism est un bloc `<script type="module">` autonome : pas de framework island ici, donc pas de bundler Vite pour ces scripts ; la partie build TS reste couverte par `astro check`/`tsc`.
- Les données sont des JSON édités à la main dans `src/data/` (pas de scraper : ce n'est pas un site d'actu).
