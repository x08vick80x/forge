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
npm run verify   # build + 9 tests unitaires + tsc strict + stylelint
```

Exit 0 ou ne change pas ce projet. Voir `05-playbook.md` pour les commandes par étapes.

> Ces fichiers décrivent l'état du dépôt à leur date de rédaction. En cas de divergence avec le code, le code a gagné — mets à jour le fichier concerné dans la même PR/modification.