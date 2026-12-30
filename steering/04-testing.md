# 04 — Tests unitaires

**Principe : pas de dépendance externe.** La suite tourne sur le runner intégré de Node (`node --test`), zéro install à faire, et elle est exécutée après `astro build` pour tester les **vrais bundles livrés au navigateur** (`dist/client/*.js`) — pas du code source transpilé dans un mock.

## Fichiers

| Fichier | Rôle |
|---|---|
| `tests/dom-shim.mjs` | Mini-DOM (Element, classList, dataset, listeners, hidden…) assez complet pour les bundles clients. Évolue au fil des bugs trouvés en test. |
| `tests/tab-navigation.test.mjs` | Tests fonctionnels de la navigation : clics → panneau basculé + masqué, `aria-selected`, hash `#/x`, hash inconnu sans crash. Importe le bundle neuf via query-string pour isoler chaque test. |
| `tests/module-wiring.test.mjs` | Garde structurelle anti-régression de la classe de bug « module export mais jamais appelé » : auto-invoque, référence template, présence du bundle dans dist/index.html. |

## Commande

```bash
npm run test    # astro build + node --test tests/  (9 tests)
npm run verify  # test + type-check strict + stylelint (le filet complet)
```

## Pourquoi jsdom/vitest et pas ces là

Hôte hors-ligne : toute nouvelle dépendance est un risque d'install ratée. Le shim dom-shim est ~100 lignes et couvre exactement ce que les bundles clients utilisent ; si un bundle introduit une API DOM non gérée (canvas, matchMedia…), étendre `dom-shim.mjs` plutôt qu'introduire un navigateur.

## En cas de test qui échoue

- Échec sur `module-wiring` → un module client n'appelle plus son init, ou un template ne référence plus `/client/<nom>.js`. Voir la « classe de bug » dans `05-playbook.md`.
- Échec sur `tab-navigation` → l'API DOM utilisée par tabs.ts n'est pas fidèlement simulée (propriété id, dataset proxy…). Vérifier `dom-shim.mjs` avant de toucher au code applicatif.