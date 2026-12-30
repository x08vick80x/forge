# 05 — Playbook de l'agent

## Environnement (Windows, hors PATH node)

Node n'est **pas** sur le PATH. Chaque commande commence par :
```bash
cd forge && export PATH="/c/Unsloth Studio (Desktop)/Fitness/.toolchain/node-v20.18.0-win-x64:$PATH" && ...
```
- `python`/`python3` du terminal est cassé sur cet hôte → utiliser l'outil python du chat.
- Le serveur de preview ne peut pas être vu depuis le navigateur de l'agent : l'utilisateur ouvre `http://127.0.0.1:4323/` lui-même (le port 4323 est celui de référence ; 4321=dev, 4322=preview script).
- Hôte hors-ligne probable : ne pas planifier `npm install <nouvelle dep>` sans vérifier d'abord que ça passe.

## Vérification en cascade (dans cet ordre)

```bash
npm run verify          # = build + tests unitaires + tsc strict + stylelint scss
```
Exit 0 partout → livré. Sinon corriger et relancer.

**Ne pas utiliser `npm run check` / `style-check` en l'état** : ils appellent `astro check`, qui crash ici avec `ERR_REQUIRE_ESM` (`@astrojs/language-server` require ESM sur Node 20). Pas un code, mais un conflit de paquets dans cet environnement. `tsc --noEmit` (strict) couvre déjà toute la logique TS ; le build Astro vérifie les templates et émet tous les bundles.

## Classe de bug n°1 : modules clients inertes

Les scripts `type="module"` différés du DOM ne sont exécutés **que** s'ils appellent eux-mêmes leur logique au niveau du fichier. Un module qui exporte `initX()` sans l'appeler se charge sans erreur et fait rien (build OK, tsc OK, page morte). Règle : chaque `src/components/**/*.ts` client se termine par `initX();`. `tests/module-wiring.test.mjs` le garde automatiquement.

## Pièges déjà traversés (à ne pas reproduire)

1. **Template string + RegExp** : `new RegExp(`^${fn}\\(\\);`)` — en JS les backslash-échappements sont absorbés par la template string avant d'arriver à RegExp. Toujours construire avec concaténation (`'^' + fn + '\\(\\);'`) ou, mieux, une comparaison ligne à ligne sans regex.
2. **`!important` sur `[hidden]`** : légitime et nécessaire ici (règles de composants plus spécifiques peuvent ré-afficher des sections masquées par JS) — l'exception est annotée avec sa raison ; ne pas en ajouter d'autres.
3. **Import dynamiques Windows** : `import(chemin-absolu)` échoue sans le protocole `file://` (`pathToFileURL`). Les tests du projet le font déjà.
4. **Astro ignore les scripts des composants** : tout JS va dans un module client + référence `/client/<nom>.js` ; ne jamais ré-embedder de logique inline dans un `.astro` (c'est la raison d'être du plugin).
5. **`astro check` casse l'hôte** : voir ci-dessus — vérifier avant de lancer, ne pas blâmer le code.
6. **Données au runtime** : `src/data/*.json` se lit via `import.meta.glob` uniquement (le build échoue en essayant un readFileSync à l'instar d'un FS hors-ligne).

## Livraison attendue d'une modification

1. Modif dans le composant concerné (astro/scss/ts si applicable).
2. `npm run verify` complet — build + 9 tests + tsc strict + stylelint.
3. Relecture du diff par l'utilisateur avant commit.