// vite-plugins/client-bundles.mjs — astro/scss/ts par composant.
// Astro ne bundle pas les scripts des composants : ce plugin rend chaque module
// client (src/components/**/<name>.ts) accessible sous /client/<name>.js.
// Le nom du module suit la casse de son composant : MetricForm.ts donne
// /client/MetricForm.js — l'URL et le fichier porteur sont donc en majuscules,
// ce que la regex ci-dessous doit accepter sous peine de 404 côté dev.
//   • dev  : resolveId mappe l'URL vers le vrai .ts ; Vite le transpile nativement
//            (esbuild TS→ESM), deps résolues à la volée via l'alias « @/ ».
//   • build: esbuild bundle autonome (deps inlinées), émis par generateBundle().

import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

// Query strings tolérés : Vite/HMR redemande le module avec « ?t=<ts> » après une
// invalidation ; sans les gérer, l'URL tombait en 404 et le module client mourait
// jusqu'au rechargement complet de la page.
const CLIENT_URL = /^\/client\/([A-Za-z][A-Za-z0-9-]*)\.js(?:\?.*)?$/;

/** Découvre toutes les entrées : tout fichier .ts sous src/components. */
function collectEntries(rootDir) {
  const entries = new Map(); // nom -> chemin absolu (pas de collision : noms uniques par composant)
  const walk = (dir) => {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) walk(full);
      else if (item.name.endsWith('.ts')) entries.set(item.name.slice(0, -'.ts'.length), full);
    }
  };
  walk(path.join(rootDir, 'src', 'components'));
  return entries;
}

/** Bundle ESM autonome : esbuild ne trace aucune dépendance externe. */
async function bundle(entryPath) {
  const result = await build({
    entryPoints: [entryPath],
    bundle: true,
    format: 'esm',
    target: 'es2018',
    write: false,
    logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}

export default function clientBundles() {
  let rootDir = null;
  let isDev = false;

  return {
    name: 'client-bundles',
    // « serve » = serveur de dev (npm run dev), sinon build/preview.
    configResolved(config) {
      rootDir = config.root;
      isDev = config.command === 'serve';
    },
    // Dev : sans mappage, Vite résout /client/<nom>.js sur le disque, ne le trouve
    // pas et répond 404 avant même d’entamer load(). On pointe l’URL vers le .ts
    // source : Vite transforme (TS→ESM), sert application/javascript et garde le module
    // dans son graph — les imports « @/… » se résolvent via l’alias du serveur.
    resolveId(id) {
      if (!isDev || rootDir === null) return null;
      const match = CLIENT_URL.exec(id);
      if (!match) return null;
      const entryPath = collectEntries(rootDir).get(match[1]);
      // Introuvable : on laisse load() lever l’erreur explicite ci-dessous.
      return entryPath ?? null;
    },
    // Filet de sécurité : si une URL /client/*.js arrive au conteneur sans avoir été
    // résolue par resolveId (entrée absente sous src/components), load() lève ici un
    // message d’erreur explicite.
    async load(id) {
      if (rootDir === null) return null;
      const match = CLIENT_URL.exec(id);
      if (!match) return null;
      const entryPath = collectEntries(rootDir).get(match[1]);
      if (!entryPath) {
        throw new Error(`Module client « ${id} » introuvable sous src/components.`);
      }
      return { contents: await bundle(entryPath), moduleType: 'js' };
    },
    // Build : chaque entrée est bundleé et émis comme asset → dist/client/*.js.
    async generateBundle() {
      if (rootDir === null) return;
      for (const [name, entryPath] of collectEntries(rootDir)) {
        this.emitFile({ type: 'asset', fileName: `client/${name}.js`, source: await bundle(entryPath) });
      }
    },
  };
}
