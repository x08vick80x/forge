# 02 — Architecture

## Un dossier par composant : `.astro` + `.scss` + `.ts`

Le projet suit **Atomic Design**, en trois niveaux sous `src/components/` : `atoms/`, `molecules/`, `organisms/`. Un composant vit dans son propre dossier, quel que soit le niveau.

| Niveau | Rôle | Exemples |
|---|---|---|
| Atomes | Primitifs réutilisés partout, aucune logique métier | `Badge`, `Button`, `Card` (slot contenu), `Field`, `Label`, `Logo` |
| Molécules | Widgets composés d'atomes **et** propriétaires de leur logique client | `Deload`, `MetricForm`, `EvolutionChart`, `ScanHistory` |
| Organismes | Sections de page, assemblent des molecules | `Header`, `Tabs`, `Metrics`, `Nutrition`, `ProgrammeSection` |

Règle de composition : une molecule ne réimplante pas la surface d'un atome — elle reçoit des props et passe ses classes BEM (`class="metric-form__submit"`) ; inversement, une molecule n'a aucune connaissance de l'organisme parent.

**Contrôles alignés au pixel.** Tous les contrôles d'une même ligne ont **la même hauteur réelle**, mesurée `getBoundingClientRect()` — pas seulement le même nombre de pixels en CSS. Une molecule ne ré-ajoute jamais de padding : c'est un atome qui le définit, et deux atomes doivent donc coïncider sans qu'un composant ait une raison d'être plus grand que l'autre.

Deux pièges, mesurés avant/après :

1. **Un `@mixin` appliqué après la classe de l'atome gagne.** `_mixins.scss` définit un `.form-input-shell` avec padding 2px/4px, tandis que `Field.scss` impose 8px — et la cascade du mixin sur la molecule l'emporte sur l'atome. Les deux champs d'une même ligne affichaient alors **24px de hauteur contre 36px** : visible, mais invisible au build.
2. **Une classe utilitaire n'est pas une garantie d'équivalence.** Le correctif passe par un atome partagé (`.custom-food-form__input`), pas par du CSS copié dans la molecule — ce qui reproduit le bug que cet outil est censé supprimer.

**Nommage : PascalCase partout**, y compris pour le fichier TypeScript client. Un dossier se lit donc entièrement dans la même casse : `MetricForm.astro`, `MetricForm.scss`, `MetricForm.ts`. C'est cohérent avec les templates et les styles ; l'ancienne convention « kebab-case pour les `.ts` » (`tabs.ts`) est **abandonnée** — voir `03-conventions.md` pour la nuance entre casse des fichiers et celle des classes CSS.

## Le plugin `vite-plugins/client-bundles.mjs` — pourquoi il existe

Astro ne bundle pas les scripts des composants. Ce plugin transforme chaque module client sous `src/components/**/*.ts` en **ES module autonome** servi sur `/client/<nom>.js` :
- en dev : le plugin mappe l'URL vers le vrai `.ts` (`resolveId`) ; Vite transpile à la demande, deps résolues à la volée via l'alias `@/` ;
- au build : esbuild bundle autonome (deps **inlinées**, aucune trace externe) émis par `generateBundle()` dans `dist/client/`.

Le template référence son bundle avec :
```astro
<script type="module" src="/client/Tabs.js"></script>
```

Deux conséquences à connaître avant de renommer un module client :
1. Le nom du bundle **dérive du nom du fichier `.ts`** — `MetricForm.ts` donne `/client/MetricForm.js`. Renommer le source change donc l'URL publique : mettre à jour template + tests qui pointent `dist/client/` en dur (`tests/tab-navigation.test.mjs`, `tests/programme-section.test.mjs`).
2. Ne jamais passer un objet JS en attribut Astro : `data-scans={scans}` rend `[object Object]` au lieu du JSON — sérialiser explicitement côté serveur (`JSON.stringify` dans le frontmatter).

Les scripts `type="module"` sont **différés** (exécutés après parsing du DOM complet), donc chaque module client appelle lui-même son init au niveau du fichier — voir la section pièges dans `05-playbook.md`. Ne jamais ajouter d'import externe (ni même Node builtin) dans un module client : esbuild ne trace rien et le navigateur n'a pas accès à l'écosystème Node.

## Routing / navigation

Tous les panneaux sont rendus d'un seul coup en SSG (`src/pages/index.astro`) ; l'affichage bascule par attribut `hidden` des `<section class="app-section" id="panel-<clé>">`. Le hash de l'URL (`#/nutrition`) restaure l'onglet au chargement.

## Programme : les séances ne sont pas des jours

`src/data/programme.json` est un catalogue de séances (`sessions[]` avec `id`, `label`, `exercises[]`). **Il n'y a aucune notion de jour dans le programme** : l'ordre du fichier est une suggestion par défaut, et les séances se déplacent à la main selon le planning réel de l'utilisateur. La clé `id` reste utile mais pour une autre raison qu'auparès — c'est une clé de lookup stable (l'historique en est indexé), pas un positionnement dans la semaine.

Conséquences concrètes, à garder en tête quand on touche au programme :
- le composant s'appelle `ProgrammeSessionCard`, la prop passe `sessions` et l'attribut d'ouverture du runner est `data-sessions` (et non `data-days`) ;
- dans le runtime client, `state.session` remplace `state.day`.

Attention à ne pas confondre deux homonymes qui coexistent dans ce dossier : `programme__start[data-session]` et la classe `.journal__entry-day` désignent des choses différentes. La première identifie une **séance du programme** ; la seconde affiche le **jour calendaire réel** d'une entrée de journal (`weekdayName(date)`, donc « lundi », « mardi »…). Renommer aveuglément l'un comme l'autre ne se voit pas à la relecture et produit un affichage faux.

## Persistance

`src/utils/storage.ts` est le **seul** accès à localStorage (get/set/migrate, clé `pwaFitnessTracker.v1`). Tout le reste de l'app passe par lui. Les types du contrat sont dans `src/types/db.ts` et n'acceptent pas les clés inconnues (`noUncheckedIndexedAccess` oblige).

## Communication entre molecules : événements DOM

Chaque module client est bundle **isolement** par esbuild, avec ses dépendances inlinées : un bundle ne peut donc pas importer un autre (`import '@/components/…'` d'une molecule vers l'autre n'est pas une option). Les échanges passent par des événements DOM.

Le contrat vit dans `src/utils/events.ts` : nom de l'événement exporté, détail typé, et la map `ForgeEventMap`. Un seul événement à ce jour :

```ts
export const MEASURE_ADDED_EVENT = 'forge:measure-added';
// détaillé par { point: MetricPoint } ; émis par MetricForm, écouté par EvolutionChart.
```

Règles : le producteur émet avec son détail typé (`new CustomEvent(MEASURE_ADDED_EVENT, { detail })`), le consommateur écoute et re-redessine sans rien savoir du reste. **Pas d'import réciproque entre bundles** — c'est la seule voie propre ; si un besoin naît, ajouter l'événement au contrat typé plutôt que de cabler une dépendance.

**L'émetteur est une seule source — ne jamais réécrire l'état à côté.** Un consommateur qui re-calcule ce que l'émetteur sait déjà divergira silencieusement : `NutritionLog` recevait `{ date, entries }` et recomposait ses propres lignes d'aliments, ce qui rendait « rien ne remonte dans le journal ». La règle retenue : l'émissoleur émet un objet complet, **prêt à afficher**, et le consommateur ne fait que peindre — pas de re-dérivation, pas d'ordre de tri différent, pas de formatage redéclaré.

**L'état initial est une prop, jamais un dérivé du DOM.** `EvolutionChart` recevait `{ measures }` mais rendait « aucune donnée » quand le container était vide : l'UI contredisait le store. La règle inverse — rendre à partir de ce que la prop dit, pas de ce que le DOM contient — n'est couverte par **aucune** assertion dans la suite : elle a été vérifiée uniquement en navigateur. C'est précisément le genre de contrat qu'une suite unitaire shimmée ne peut pas garantir ; si une molecule ajoute un état vide visible, il faut un test qui l'exprime explicitement plutôt que de considérer les 22 assertions existantes comme filet.

## Logique décentralisée, pas centralisée

`src/components/organisms/Metrics/` n'a **pas** de module client global : la logique vit dans le dossier de la molecule qui s'en occupe (`MetricForm` écrit et valide, `EvolutionChart` dessine et écoute, `ScanHistory` exporte le CSV, `Deload` tient le compte à rebours). L'ancien `organisms/MetricsSection/metrics-section.ts` est supprimé — ne pas le recréer par réflexe ; une molecule qui a besoin de données reçoit des props depuis son `.astro` (déjà sérialisées JSON quand c'est du structured data).