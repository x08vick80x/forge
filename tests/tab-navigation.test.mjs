// tab-navigation.test.mjs — tests fonctionnels du bundle dist/client/tabs.js
// exécutés dans un DOM shim : c'est exactement le code livré au navigateur.
// Le script de test lance d'abord `astro build` (voir package.json → "test").
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { installGlobals } from './dom-shim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE_PATH = path.resolve(__dirname, '..', 'dist', 'client', 'tabs.js');

/** Importe le bundle neuf (query unique) et renvoie l'environnement shim. */
async function loadTabs(spec) {
  const env = installGlobals({
    buttons: [
      { panel: 'programme', active: true },
      { panel: 'nutrition', active: false },
      { panel: 'metrics', active: false },
    ],
    sections: [
      { id: 'panel-programme' },
      { id: 'panel-nutrition', hidden: true },
      { id: 'panel-metrics', hidden: true },
    ],
    hash: spec.hash ?? '',
  });
  // Windows : les imports dynamiques exigent une URL file:// (pas un chemin).
  const version = `?t=${Date.now()}-${Math.random()}`;
  await import(`${pathToFileURL(BUNDLE_PATH).href}${version}`);
  return env;
}

function activeButtons(env) {
  return env.buttons.filter((b) => b.classList.contains('tabs__button--active'));
}

function visibleSection(env) {
  return env.sections.find((s) => !s.hidden);
}

test("l'auto-initalisation attache les écouteurs au chargement", async () => {
  const env = await loadTabs({});
  assert.ok(env.buttons.every((b) => b.listeners.get('click').length === 1), 'un listener par bouton');
});

test('un clic sur Nutrition affiche le panneau nutrition et masque les autres', async () => {
  const env = await loadTabs({});
  env.buttons[1].click(); // nutrition

  assert.deepEqual(activeButtons(env).map((b) => b.dataset.panel), ['nutrition']);
  assert.equal(visibleSection(env).id, 'panel-nutrition');
  assert.equal(env.sections[0].hidden, true);
  assert.equal(env.sections[2].hidden, true);
  assert.equal(env.buttons[1].getAttribute('aria-selected'), 'true');
  assert.equal(env.buttons[0].getAttribute('aria-selected'), 'false');
});

test('un clic sur Métriques fonctionne aussi (non régression du narrowing)', async () => {
  const env = await loadTabs({});
  env.buttons[2].click(); // metrics

  assert.equal(visibleSection(env).id, 'panel-metrics');
  assert.ok(activeButtons(env).every((b) => b.dataset.panel === 'metrics'));
});

test("revenir à Programme restaure l'état par défaut", async () => {
  const env = await loadTabs({ hash: '#/nutrition' });
  env.buttons[0].click(); // programme

  assert.equal(visibleSection(env).id, 'panel-programme');
});

test('le hash #/metrics active le bon panneau au chargement', async () => {
  const env = await loadTabs({ hash: '#/metrics' });

  assert.equal(visibleSection(env).id, 'panel-metrics');
  assert.ok(activeButtons(env).every((b) => b.dataset.panel === 'metrics'));
});

test('un hash inconnu ne casse pas la navigation', async () => {
  const env = await loadTabs({ hash: '#/inconnu' });

  // Le programme (défaut du markup) doit rester visible, aucune erreur n'est levée.
  assert.equal(visibleSection(env).id, 'panel-programme');
});