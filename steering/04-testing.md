# 04 — Tests unitaires

**Principe : pas de dépendance externe.** La suite tourne sur le runner intégré de Node (`node --test`), zéro install à faire, et elle est exécutée après `astro build` pour tester les **vrais bundles livrés au navigateur** (`dist/client/*.js`) — pas du code source transpilé dans un mock.

## Fichiers

| Fichier | Rôle |
|---|---|
| `tests/dom-shim.mjs` | Mini-DOM (Element, classList, dataset, listeners, hidden…) assez complet pour les bundles clients. Évolue au fil des bugs trouvés en test. |
| `tests/tab-navigation.test.mjs` | Tests fonctionnels de la navigation : clics → panneau basculé + masqué, `aria-selected`, hash `#/x`, hash inconnu sans crash. Importe le bundle neuf via query-string pour isoler chaque test. |
| `tests/module-wiring.test.mjs` | Garde structurelle anti-régression de la classe de bug « module export mais jamais appelé » : recure **tout** `src/components/`, auto-invoque, référence template, vérifie qu'aucun bundle client n'est orphelin (chaque `.ts` a bien une sortie dans `dist/client/`) **et compare la casse stockée par git aux chemins du disque** (le seul signal qui survit à l'insensibilité de Windows à la casse — sinon Vercel 404). |
| `tests/programme-section.test.mjs` | Squelette Programme ↔ module client : ids attendus, classes crochets, wiring des éléments. Importe le bundle neuf via query-string pour isoler chaque test. |
| `tests/repro-seance-launch.mjs` | Reproduction ciblée du lancement de séance (diagnostic/bug passé) — ne fait pas partie des assertions de livrabilité, mais sert de filet quand on touche au runner. |

## Commande

```bash
npm run test    # astro build + node --test tests/   (21 assertions)
npm run verify  # test + tsc --noEmit strict + stylelint scss (le filet complet)
```

## Pourquoi jsdom/vitest et pas ces là

Hôte hors-ligne : toute nouvelle dépendance est un risque d'install ratée. Le shim dom-shim est ~100 lignes et couvre exactement ce que les bundles clients utilisent ; si un bundle introduit une API DOM non gérée (canvas, matchMedia…), étendre `dom-shim.mjs` plutôt qu'introduire un navigateur.

## En cas de test qui échoue

- Échec sur `module-wiring` → un module client n'appelle plus son init, ou un template ne référence plus `/client/<Nom>.js`, ou le nom du module et le bundle émis divergent (renommage non propagé), ou « Casse git ≠ disque » : un renommage de casse n'a pas été commité (`git mv`), donc sur Linux/Vercel l'URL demandée ne correspond plus au fichier construit. Voir la « classe de bug » dans `05-playbook.md`.

## Le palier au-dessus des tests unitaires : vérification navigateur

Les tests shimmés prouvent que le code livré s'exécute ; ils ne prouvent pas que **la page** affiche ce qui doit s'afficher (voir le bug `.app-section`, qui passait la suite à 100 %). Avant de conclure un changement visible, lancer `_preview/e2e-metrics.py` contre `astro preview` — c'est Playwright headless, déjà installé sur l'hôte (`_preview/shots/` pour les captures).

Il vérifie ce que les tests unitaires ne peuvent pas voir : zéro erreur JS au chargement, bundles réellement chargés, countdown rendu et barre alimentée, CSV exporté avec son contenu **effectif** (pas juste le nom du fichier), persistance au storage après une soumission répétée, canvas redessiné par l'événement inter-molecule. Le port est configurable (`FORGE_PORT`, défaut 4322).

Un garde-fou ne doit jamais masquer une régression : un `try/catch` qui avale le JSON mal formé a rendu « zéro ligne exportée » pendant tout un cycle de test. Catcher pour robustesse, mais **asserter** sur le résultat attendu après.
- Échec sur `tab-navigation` → l'API DOM utilisée par tabs.ts n'est pas fidèlement simulée (propriété id, dataset proxy…). Vérifier `dom-shim.mjs` avant de toucher au code applicatif.