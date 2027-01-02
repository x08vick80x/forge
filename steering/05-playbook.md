# 05 — Playbook de l'agent

## Environnement (Windows, hors PATH node)

Node n'est **pas** sur le PATH. Chaque commande commence par :
```bash
cd forge && export PATH="/c/Unsloth Studio (Desktop)/Fitness/.toolchain/node-v20.18.0-win-x64:$PATH" && ...
```
- `python`/`python3` (alias Windows Store) ne fonctionne **pas** dans le terminal. Le lanceur qui marche est `py`, mais avec des restrictions à connaître :
  - `py -c "code"` ✓ et `py - < script.py` ✓ ;
  - `py chemin/script.py` ✗ → renvoie « Python est introuvable… Microsoft Store » (exit 49) alors que `py --version` répond ;
  - pour un script du projet : `py - < _preview/e2e-metrics.py` ou `runpy.run_path(...)`. Ne pas conclure « pas de Python » sur ce message.
- Les serveurs portés par l'agent ne sont pas visibles dans le navigateur de l'utilisateur → lui donner une URL (`astro dev` = 4321, `npm run preview` = 4322). Attention : **`astro preview` retombe automatiquement sur un autre port si 4322 est pris** (le log affiche « Port … is in use, trying another one ») — lire le port dans la sortie du job background et l'adapter à l'e2e (`FORGE_PORT`).
- Hôte hors-ligne probable : ne pas planifier `npm install <nouvelle dep>` sans vérifier d'abord que ça passe. Playwright (chromium + headless shell) est déjà présent sous `ms-playwright/` et sert les tests navigateur.

## Le port est une surprise à surveiller, pas un détail

Un job lancé en arrière-plan sur un port occupé ne crashera pas — il passera ailleurs silencieusement. Toujours lire la sortie (`background_task` → status/output) avant de donner ou d'utiliser une URL dans l'e2e.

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
7. **Objet passé en attribut Astro** : `data-x={obj}` rend `[object Object]`. Toujours `JSON.stringify` côté serveur ; et si le client lit cet attribut dans un `try/catch`, vérifier qu'il échoue **bruyamment** — c'est un filet qui peut avoir masqué une régression complète pendant des tests verts.
8. **Classes crochets JS perdues au refactoring** : la classe `.app-section` est le contrat entre `Tabs.ts` et les sections du DOM ; la déplacer ou l'ometre rend le panneau invisible sans aucune erreur (build, tests et console tous verts). Ajouter un commentaire explicite sur chaque classe qui n'a pas de usage visuel obvious.
9. **Casse des modules clients** : le nom du `.ts` devient l'URL publique (`/client/MetricForm.js`) via la regex `CLIENT_URL` du plugin. Renommage = template + tests `dist/client/*` + regex à suivre, sinon 404 côté dev (et build « verte » avec URLs cassées).
10. **Scripts chargés au boot en SSG** : tous les bundles des molecules sont référencés sur la même page ; le découpage par molecule n'allège pas la charge initiale (statique + tout chargé). Le vrai gain viendrait d'un `import()` dynamique au premier affichage de l'onglet — pas encore fait.
11. **Renommer un composant en changeant sa casse** : le système de fichiers Windows est insensible à la casse et `core.ignorecase=true` fait taire le changement dans `git status` — `Tabs.ts` sur le disque, `tabs.ts` stocké dans git. Tout reste vert en local (le plugin lit le disque), mais sur Linux/Vercel il émet `/client/tabs.js` pendant que `Tabs.astro` demande `/client/Tabs.js` → 404 silencieux en prod (`ERR_ABORTED`, aucune trace côté build). Correctif : `git mv old/new`. Le garde « Casse git ≠ disque » de `module-wiring.test.mjs` le détecte avant le déploiement ; ne pas le retirer sous prétexte qu'il échoue sur les fichiers non suivis.
12. **Les régressions visuelles sont invisibles à `npm run verify`** — et c'est la classe de bug la plus chère ici. Build, tsc strict, stylelint et les 22 assertions passent tous alors que le journal du jour ne s'affichait pas et qu'un champ débordait de 74px sous mobile. Ne jamais conclure « ça marche » sur un test vert : **vérifier dans le navigateur**, ou écrire une assertion qui échoue avant le correctif. Les tests unitaires shimmés prouvent l'exécution du code livré, pas que la page affiche ce qu'elle doit afficher.
13. **Un changement de surface CSS ne se juge pas sur le fichier touché** : deux règles à spécificité comparable sont triées dans un ordre qui n'est pas celui du source (mixin appliqué après l'atome, `!important` d'un module voisin). Mesurer en navigateur avant/après — c'est la seule preuve.

## Vérification visuelle obligatoire avant livraison

Un changement visible n'est pas vérifié par `npm run verify`. Deux outils, à lancer dans cet ordre :

```bash
cd forge && export PATH="/c/Unsloth Studio (Desktop)/Fitness/.toolchain/node-v20.18.0-win-x64:$PATH" \
  && npm run preview   # background ; lire le port réel dans la sortie du job (pas 4322 par défaut)
py - < _preview/cdp_scan.py
```

`_preview/cdp_scan.py` pilote Chrome headless en stdlib (client CDP, aucune dep) : il passe 7 largeurs de viewport (360/375/414/430/640/768/1024), ouvre chaque panneau et signale tout débordement horizontal ainsi que l'écart de hauteur entre les contrôles d'une même ligne, puis écrit une capture dans `_preview/nutrition-<largeur>.png`. **Exit non-zero si un seul debord.** Avant le correctif du champ `kcal` il rapportait 3 débordements ; après : 0. Un scan qui ne sort pas d'un nombre est donc à lire comme un nombre, pas comme une impression.

Pour un changement fonctionnel (pas de layout) : capture avant/après + comparaison des états DOM (`textContent`, `hidden`, attributs). Une assertion unitaire ajoutée **avant** le correctif — qui échoue puis passe après — est la seule preuve que la suite aurait détecté la régression ; sinon elle reste verte et ne garde rien.

## Livraison attendue d'une modification

1. Modif dans le composant concerné (astro/scss/ts si applicable).
2. `npm run verify` complet — build + tests + tsc strict + stylelint.
3. Sur un changement **visible** : serveur monté en arrière-plan + `_preview/e2e-metrics.py` (ou capture navigateur) pour confirmer le rendu, pas seulement l'absence d'erreur.
4. Relecture du diff par l'utilisateur avant commit.