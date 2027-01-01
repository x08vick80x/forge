# 03 — Conventions de code

## CSS — BEM + nesting, variables obligatoires

- **BEM strict** : `.block__element--modifieur`. Les éléments enfants sont écrits dans le bloc parent via `&__element` et les sous-éléments via `&-subelement` quand nécessaire (ex. `.exercise { &__sets { &-row {} } }`). Interdit : descendant selector non BEM, classes sur des éléments sans rôle sémantique.
- **Variables SCSS pour tout ce qui est couleur** — pas de hex littéraux dans les composants ; `color-mix(in srgb, var(--accent), ...)` plutôt que des valeurs hardcodées (plusieurs fois c'est déjà arrivé et le vert résiduel a survécu à la bascule orange).
- **stylelint v16 avec `config-standard-scss` + `order`**, assez strict : BEM, pas d'ID dans les sélecteurs, pas de couleurs en dur, une declaration par ligne, etc. La config vit dans `.stylelintrc.json`. Les seules exceptions autorisées sont explicitement annotées (`/* stylelint-disable-next-line */`) avec la raison.
- **Imports SCSS via alias `@/`** pour tout ce qui sort d'un dossier de composant : `@use '@/styles/variables' as *` (et `themes`, `mixins`), jamais de chemins relatifs profonds (`../../../../…`). Les partials d'un même composant se référencent en relatif (`./_shell` au sein des `styles/` du programme) ; l'orchestrateur de style de l'app reste unique : `src/styles/main.scss` (entry de Layout.astro).

## TypeScript — mode strict maximal

- Alias `@/` → `/src` (config Astro/Vite).
- Toutes les interfaces de données dans `src/types/` (db.ts, training.ts, ui.ts…), réexportées depuis `types/index.ts`. Pas d'inline types dans les composants quand un type existant correspond.
- Flags actifs : `strict`, `noUncheckedIndexedAccess`, etc. Tout est compilé par esbuild puis vérifié par `tsc --noEmit` (astro check ne remplace pas tsc).
- Les fonctions utilitaires (`dom.ts`, `dates.ts`, `canvas.ts`, `storage.ts`) sont des modules purs avec types exportés ; les composants restent des orchestreurs.
- **Scripts clients = `.ts` uniquement**, dans le dossier du composant (`src/components/<niveau>/<Dir>/<Dir>.ts`), bundlés par le plugin `vite-plugins/client-bundles.mjs` (esbuild → ESM autonome) et servis au navigateur sous `/client/<Dir>.js`. Le `<script src="/client/*.js">` du template référence donc un artefact de build, jamais un fichier source : ne pas créer de `.js` parallèle et ne pas renommer le `.ts` sans mettre à jour la référence template **et** les tests qui lisent `dist/client/` en dur.

## Nommage

Fichiers (`.astro`, `.scss`, `.ts` client) : **PascalCase**, alignés sur le dossier du composant (`MetricForm.astro`, `MetricForm.scss`, `MetricForm.ts`). Pas d'abréviations mystérieuses.

La casse ne s'étend **pas** aux identifiants runtime, qui sont publics et figés : classes BEM kebab-case (`metric-form__submit`), IDs DOM en kebab-case (`#evolution-chart`, `panel-programme`). Un refactoring de dossiers ou de noms de fichiers n'efface donc pas la cohérence CSS ; inversement, renommer un id/classe impose de toucher CSS + JS + tests ensemble.

Les classes qui servent de **crochet JS** sont une catégorie à part : elles ne doivent jamais disparaître « parce que plus personne ne les lit ». `.app-section` (bascule des panneaux par `Tabs.ts`) en est l'exemple — perdre cette classe lors d'un déplacement de dossier rend le panneau inactif sans la moindre erreur.

Les **aliases d'import** sont acceptés pour alléger les chemins : `@/components`, et un alias par niveau quand cela raccourcit un import récurrent (`atoms` → `@/components/atoms`). Le chemin n'est pas une abréviation mystérieuse quand il reste lisible à la lecture du fichier.