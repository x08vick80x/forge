// module-wiring.test.mjs — garde structurelle contre la classe de bug qui a
// cassé la navigation : un module client exporte `initX()` sans jamais l'appeler.
// Vérifie aussi que chaque template référence son bundle et que le HTML rendu
// contient tous les scripts clients (requiert dist/, construit avant ces tests).
// Couvre atoms, molecules et organisms : un molecule déplace sa logique dans son
// propre dossier, ce garde doit donc s'appliquer à tous les niveaux.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COMPONENT_DIR = path.join(ROOT, 'src', 'components'); // atoms, molecules et organisms.

/** Récurse sous src/components et renvoie tous les dossiers (parents inclus). */
function allDirs(dir) {
  const out = [dir];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) out.push(...allDirs(path.join(dir, entry.name)));
  }
  return out;
}

/** Liste les couples (module .ts, template .astro) des composants en astro/scss/ts. */
function listModules() {
  const modules = [];
  for (const dir of allDirs(COMPONENT_DIR)) {
    const tsFiles = fs.readdirSync(dir).filter((f) => f.endsWith('.ts'));
    // Composants sans runtime client (markup pur, ex. Header allégé) : rien à câbler.
    if (tsFiles.length === 0) continue;
    const name = path.basename(dir);
    assert.equal(tsFiles.length, 1, `${name} : exactement un module client`);
    modules.push({ name: tsFiles[0].replace(/\.ts$/, ''), file: path.join(dir, tsFiles[0]), dir });
  }
  return modules;
}

test("chaque module client s'auto-initalise (régression navigation)", () => {
  for (const mod of listModules()) {
    const source = fs.readFileSync(mod.file, 'utf8');

    // Exporte une fonction initX()…
    const exportMatch = source.match(/export function (init\w+)\(\): void/);
    assert.ok(exportMatch, `${mod.name} : exporte un init`);
    const fnName = exportMatch[1];

    // …et l'appelle au niveau du module (les scripts type=module sont différés
    // jusqu'au DOM complet, l'appel direct est donc sûr et attendu).
    // Comparaison ligne à ligne : pas d'échappement RegExp dans une template string.
    const invoked = source.split('\n').some((line) => line.trim() === `${fnName}();`);
    assert.ok(invoked, `${mod.name} : ${fnName}() doit être auto-invoqué`);
  }
});

// Ce garde est spécifique à l'hôte de dev : sous Windows, le système de fichiers
// est insensible à la casse et core.ignorecase=true fait taire les renommages
// (core.ignoreCase) — un fichier peut être renommé Tabs.ts sur le disque sans que
// git enregistre rien. Sur Linux, où Vercel build, la divergence se voit : le
// plugin client-bundles nomme sa sortie d'après le fichier source donc émet
// /client/tabs.js pendant que Tabs.astro demande /client/Tabs.js → 404 en prod.
// D'où la comparaison avec les chemins réellement stockés par git, case-sensibles.
test('la casse des modules clients est identique entre git et le disque', (t) => {
  let tracked;
  try {
    tracked = execFileSync('git', ['ls-files'], { cwd: ROOT }).toString().trim();
  } catch (err) {
    t.skip(`git indisponible sur cet hôte (${err.code || 'ERR'}) : garde non applicable`);
    return;
  }

  // git rend des chemins RELATIFS à la racine du dépôt ; allDirs() produit des
  // chemins ABSOLUS. Comparer les deux sans normaliser donne « tout diverge » :
  // on renvoie donc chaque côté au même format (absolu, separateurs natifs).
  const toNative = (posixRel) => path.join(ROOT, ...posixRel.split('/'));
  const trackedPaths = new Set(
    tracked.split(/\r?\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .filter((p) => p.startsWith('src/components/') && p.endsWith('.ts'))
      .map(toNative),
  );

  const diskPaths = new Set();
  for (const dir of allDirs(COMPONENT_DIR)) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.ts')) {
        diskPaths.add(path.join(dir, entry.name)); // déjà absolu.
      }
    }
  }

  const rel = (p) => path.relative(ROOT, p);
  const missingFromGit = [...diskPaths].filter((p) => !trackedPaths.has(p)).map(rel);
  const extraInGit = [...trackedPaths].filter((p) => !diskPaths.has(p)).map(rel);

  assert.equal(missingFromGit.length, 0,
    `Casse git ≠ disque : ${missingFromGit.map((p) => p.slice(ROOT.length + 1)).join(', ')}` +
    ' — un renommage de casse non commité se résoudra en 404 sur Vercel (Linux).');
  assert.equal(extraInGit.length, 0,
    `Chemin git absent du disque : ${extraInGit.map((p) => p.slice(ROOT.length + 1)).join(', ')}`);
});

test('chaque template référence son bundle /client/<nom>.js', () => {
  for (const mod of listModules()) {
    const templates = fs.readdirSync(mod.dir).filter((f) => f.endsWith('.astro'));
    assert.ok(templates.length > 0, `${mod.name} : un template astro existe`);
    let found = false;
    for (const tpl of templates) {
      if (fs.readFileSync(path.join(mod.dir, tpl), 'utf8').includes(`/client/${mod.name}.js`)) found = true;
    }
    assert.ok(found, `${mod.name} : le template référence /client/${mod.name}.js`);
  }
});

test('le HTML rendu embarque tous les bundles clients (dist/)', () => {
  const htmlPath = path.join(ROOT, 'dist', 'index.html');
  assert.ok(fs.existsSync(htmlPath), 'dist/index.html présent — lancer le test via npm run test');
  const html = fs.readFileSync(htmlPath, 'utf8');
  for (const mod of listModules()) {
    assert.match(html, new RegExp(`<script type="module" src="/client/${mod.name}\.js"`), `${mod.name} référencé dans dist/index.html`);
    assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'client', `${mod.name}.js`)), `bundle dist/client/${mod.name}.js émis`);
  }

  // Chaque molecule émet son script dans son propre template : on vérifie aussi
  // qu'aucun bundle orphelin (émis mais jamais référencé) ne traîne.
  for (const file of fs.readdirSync(path.join(ROOT, 'dist', 'client'))) {
    const name = file.replace(/\.js$/, '');
    assert.ok(html.includes(`/client/${name}.js`), `dist/client/${file} émis mais jamais référencé par le HTML`);
  }
});