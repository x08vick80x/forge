# Steering — corpus de connaissance du projet

Documentation opérationnelle pour qu'une IA (ou une personne) puisse intervenir sur ce projet sans repartir de zéro.

**Avant toute modification, lis ces fichiers dans cet ordre :**

| Fichier | Contenu |
|---|---|
| `01-project.md` | Quoi, pour qui, données où, fonctionnalités |
| `02-architecture.md` | astro/scss/ts par composant, plugin client-bundles, PWA |
| `03-conventions.md` | BEM + variables SCSS, stylelint strict, TS strict, types |
| `04-testing.md` | Suite de tests unitaires, DOM shim, ce que chaque test garde |
| `05-playbook.md` | Commandes exactes, environnement Windows hors PATH node, pièges connus |

**Protocole minimal avant de livrer un changement :**

```bash
npm run verify   # build + suite de tests + tsc strict + stylelint
# Sur un changement visible : astro preview en arrière-plan + py - < _preview/e2e-metrics.py
```

Exit 0 ou ne change pas ce projet. Voir `05-playbook.md` pour les commandes par étapes.

> Ces fichiers décrivent l'état du dépôt à leur date de rédaction. En cas de divergence avec le code, le code a gagné — mets à jour le fichier concerné dans la même PR/modification.

**Dernière mise à jour : 2027-01-02.** Constat appliqué lors de la session sur Nutrition/CustomFoodForm : le chapitre Atomic Design citait encore `NutritionSection` (devenu `Nutrition`, commit `8384bb1`) — corrigé ici, même règle que ci-dessous. Nouveaux chapitres ajoutés cette session : règles de contrat d'événements inter-molecules (`02-architecture.md`), vérification navigateur obligatoire et `_preview/cdp_scan.py` (`05-playbook.md`). Ces deux derniers sont à considérer comme un seul travail : les tests shimmés
prouvent l'exécution du code livré, pas que la page affiche ce qu'elle doit afficher.
Les nouveaux chapitres ajoutés lors de cette session : Atomic Design (atoms/molecules/organisms), contrat d'événements inter-molecules (`utils/events.ts`), logique décentralisée par molecule, casse PascalCase des modules clients et la nuance qui ne s'étend pas aux classes CSS.