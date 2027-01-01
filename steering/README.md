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

Dernière mise à jour : **2027-01-01**. Constat appliqué : les mentions de « kebab-case pour les `.ts` clients », de `MetricsSection` et de « 9 tests » étaient fausses vis-à-vis du code ; elles ont été corrigées ici. Ces deux derniers sont à considérer comme un seul travail : les tests shimmés
prouvent l'exécution du code livré, pas que la page affiche ce qu'elle doit afficher.
Les nouveaux chapitres ajoutés lors de cette session : Atomic Design (atoms/molecules/organisms), contrat d'événements inter-molecules (`utils/events.ts`), logique décentralisée par molecule, casse PascalCase des modules clients et la nuance qui ne s'étend pas aux classes CSS.