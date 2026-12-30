// vite-plugins/client-bundles.mjs — astro/scss/ts par composant.
// Astro ne bundle pas les scripts des composants : ce plugin transforme chaque
// module client (src/components/**/<name>.ts) en ES module autonome servi sur
// /client/<name>.js — compilé à la demande en dev, bundle réel au build via
// esbuild. Les templates y référencent avec <script type="module" src="/client/<name>.js">.

import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const CLIENT_URL = /^\/client\/([a-z][a-z0-9-]*)\.js$/;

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

  return {
    name: 'client-bundles',
    configResolved(config) {
      rootDir = config.root;
    },
    // Dev : le middleware Vite intercepte /client/*.js et compile à la demande.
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
