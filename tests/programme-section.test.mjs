// programme-section.test.mjs — intégrité du câblage squelette ↔ module client.
// Le cas de bug qui a coûté 30 minutes : un id attendu par le script mais absent
// du template (ou l'inverse) laisse une UI morte sans la moindre erreur visible.
// Ici, chaque étape du parcours est vérifiée sur le bundle dist réel.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClock, installGlobals, pressKey, createProgrammeSkeleton } from './dom-shim.mjs';

const BUNDLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'client', 'ProgrammeSection.js');
const STORAGE_KEY = 'pwaFitnessTracker.v1';

/** Programme de test : des séances sans notion de jour (le runner enchaîne les
 * exercices, pas les jours). `id` reste une clé stable car l'historique n'y dépend pas. */
const SESSIONS = [
  { id: 'p01', label: 'Pectoraux / Dos', exercises: [{ key: 'bench', name: 'Développé couché', target: '4 × 8' }] },
  { id: 'p02', label: 'Jambes', exercises: [{ key: 'squat', name: 'Squat', target: '5 × 6' }] },
];

/** Date du jour en heure locale, même logique que utils/dates.todayIso(). */
function todayIso(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function memoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
}

/** Squelette + globals horloge/localStorage, puis import du bundle livré.
 * `programme` est le catalogue de séances ; `sessions` est déjà le seed de la DB :
 * deux concepts distincts, donc deux noms distincts. */
async function boot({ programme = SESSIONS, sessions = {} } = {}) {
  const skeleton = createProgrammeSkeleton({ sessions: programme });
  const clock = createClock();
  // memoryStorage attend un objet de stockage brut { CLÉ : JSON } : on sérialise
  // la DB comme le ferait utils/storage.saveDb (sinon getDb repart d'une DB vide).
  const dbSeed = JSON.stringify({ version: 1, sessions, nutrition: {}, settings: { proteinTarget: 160, deloadDate: null }, metrics: { points: [], scans: [] } });
  installGlobals({ document: skeleton.document, clock, localStorage: memoryStorage({ [STORAGE_KEY]: dbSeed }) });
  // Query de version par test : sans cela Node réutilise le bundle déjà évalué,
  // dont les références DOM pointent vers un skeleton antérieur (et chaque test
  // construit le sien). Même technique que tests/tab-navigation.test.mjs.
  const busted = `${pathToFileURL(BUNDLE).href}?t=${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await import(busted); // auto-initalise le module sur CE squelette

  const el = (idKey) => skeleton.document.getElementById(idKey);
  const ui = {
    root: el('session-runner'), main: el('runner-main'), pause: el('runner-pause'), close: el('runner-close'),
    weight: el('runner-weight'), reps: el('runner-reps'), timer: el('runner-timer'), restOut: el('runner-rest-out'),
    presets: el('runner-presets'), recapList: el('runner-recap-list'), journalList: el('journal-list'),
    overlay: el('journal-overlay'), confirm: el('runner-confirm'),
    stage: (phase) => skeleton.stages[phase],
    chips: [...skeleton.stages.ready.querySelectorAll('.runner__effort-chip')],
    db: () => JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY)), // lecture du stockage en mémoire
  };
  // `stage(phase)` et `ui.stage(phase)` : accès direct aux scènes du runner.
  const stage = (phase) => skeleton.stages[phase];
  return { ...skeleton, stage, clock, ui: { ...ui, stage } };
}

/** Ouvre une séance (clic sur le bouton de lancement de sa carte). */
function openSession(ctx, sessionIndex = 0) { ctx.startButtons[sessionIndex].click(); }

/** Saisit charge et reps puis clique le bouton principal de la scène courante. */
function startSet(ctx, weightKg, reps) {
  ctx.ui.weight.value = String(weightKg);
  ctx.ui.reps.value = String(reps);
  ctx.ui.main.click();
}

/** Écoule la pause en cours jusqu'à son terme (rAF piloté par l'horloge de test). */
function finishRest(ctx, guard = 400) {
  while (!ctx.stage('rest').hidden && guard-- > 0) ctx.clock.tick(1_500);
}

/** Sélection de la ressource : une seule chip active, à la clé demandée. */
function assertSingleSelection(list, expectedKey) {
  const selected = list.filter((chip) => chip.classList.contains('is-selected'));
  assert.equal(selected.length, 1, `une seule sélection attendue (trouvé ${selected.length})`);
  assert.equal(selected[0].getAttribute('data-effort'), expectedKey);
}

test('needId résout tous les ids du squelette (sinon le module ne démarre pas)', async () => {
  const ctx = await boot();
  assert.equal(ctx.ui.root.hidden, true, 'runner fermé avant le clic');
});

test('clic sur Lancer la séance ouvre le runner en phase ready', async () => {
  const ctx = await boot();
  openSession(ctx);

  assert.equal(ctx.ui.root.hidden, false);
  assert.equal(ctx.body.classList.contains('runner-open'), true, 'scroll verrouillé comme l\'ancien runtime');
  assert.equal(ctx.stage('ready').hidden, false, 'seule la scène ready est visible');
  for (const phase of ['rest', 'done', 'recap']) {
    assert.equal(ctx.stage(phase).hidden, true, `scène ${phase} masquée`);
  }
  assert.match(ctx.ui.journalList.textContent ?? '', /|Aucune séance/); // journal vide au démarrage
});

test('ressenti : seule la chip choisie est active (normal par défaut)', async () => {
  const ctx = await boot();
  openSession(ctx);
  assertSingleSelection(ctx.ui.chips, 'normal');

  ctx.ui.chips[2].click(); // « dur »
  assertSingleSelection(ctx.ui.chips, 'dur');
});

test('pause : décompte figé puis reprise sans réinitialisation', async () => {
  const ctx = await boot();
  openSession(ctx);
  startSet(ctx, 60, 8); // → scène pause (pause par défaut 1 min)

  ctx.ui.pause.click(); // on met en pause
  ctx.clock.tick(5_000); // le navigateur tournerait, mais l'horloge avance sans décompte
  const frozen = ctx.ui.timer.textContent;
  ctx.clock.tick(1_000);
  assert.equal(ctx.ui.timer.textContent, frozen, 'le chrono ne descend pas pendant la pause');

  ctx.ui.pause.click(); // reprise : le décompte repart là où il était
  ctx.clock.tick(1_000);
  assert.notEqual(ctx.ui.timer.textContent, frozen, 'la reprise relance bien le décompte');
});

test('réglage de la pause : bornes 10 s et 5 min respectées', async () => {
  const ctx = await boot();
  openSession(ctx);
  startSet(ctx, 60, 8);

  const dec = ctx.document.getElementById('runner-rest-dec');
  for (let i = 0; i < 40; i += 1) dec.click(); // on sature vers le bas
  assert.match(ctx.ui.restOut.textContent ?? '', /^10 s$/);

  const inc = ctx.document.getElementById('runner-rest-inc');
  for (let i = 0; i < 80; i += 1) inc.click(); // puis vers le haut
  assert.match(ctx.ui.restOut.textContent ?? '', /300 s/);
});

test('préréglage de pause : seul le choix correspondant est actif', async () => {
  const ctx = await boot();
  openSession(ctx);
  startSet(ctx, 60, 8);
  ctx.ui.presets.querySelector('[data-rest="120000"]').click(); // 2 min

  const active = [...ctx.ui.presets.querySelectorAll('.runner__rest-preset')].filter((b) => b.classList.contains('is-active'));
  assert.equal(active.length, 1);
  assert.equal(active[0].getAttribute('data-rest'), '120000');
});

test('séance complète : trois séries puis récapitulatif construit en DOM', async () => {
  const ctx = await boot();
  openSession(ctx); // une exo dans cette séance

  startSet(ctx, 60, 8); finishRest(ctx);   // série 1 → on repart en saisie
  assert.equal(ctx.stage('ready').hidden, false);
  startSet(ctx, 65, 7); finishRest(ctx);   // série 2
  startSet(ctx, 70, 6); finishRest(ctx);   // série 3

  assert.equal(ctx.stage('done').hidden, false, 'fin de série atteint : plus aucune saisie');
  ctx.ui.main.click(); // → récapitulatif (dernier exo de la journée)

  assert.equal(ctx.stage('recap').hidden, false);
  const rows = ctx.ui.recapList.children;
  assert.equal(rows.length, 1, 'une ligne par exercice joué');
  assert.match(rows[0].querySelector('.recap-row__name').textContent ?? '', /Développé couché/);

  // Hint « journée facile » : aucune série dure ou échec → il doit apparaître.
  assert.equal(ctx.document.getElementById('runner-recap-hint').hidden, false);

  const saved = ctx.ui.db().sessions.bench?.[todayIso()];
  assert.ok(saved, 'la séance du jour est enregistrée dans le stockage');
  assert.equal(saved.sets.length, 3, 'trois séries conservées (sauvegarde au fil de l\'eau)');
  assert.equal(Math.max(...saved.sets.map((s) => s.weightKg)), 70);
});

test('journal : une séance archivée ouvre ses stats dans le overlay', async () => {
  const yesterday = todayIso(new Date(`${todayIso()}T12:00:00Z`)).slice(0, 8) + '-';
  const d = new Date(`${todayIso()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1); // hier (UTC local de l'horloge de test)
  const yesterdayIso = todayIso(d);

  const ctx = await boot({ sessions: { bench: { [yesterdayIso]: { date: yesterdayIso, sets: [{ weightKg: 50, reps: 8 }] } } } });

  const entries = ctx.ui.journalList.children;
  assert.equal(entries.length, 1, 'la séance d\'hier apparaît dans le journal');
  entries[0].click(); // ouvre le détail

  assert.equal(ctx.ui.overlay.hidden, false);
  assert.equal(ctx.body.classList.contains('journal-open'), true);
  const items = ctx.document.getElementById('journal-ex-list').children;
  assert.equal(items.length, 1);
  assert.match(items[0].querySelector('.journal-overlay__exercise-name').textContent ?? '', /Développé couché/);

  pressKey('Escape'); // Échap ferme l'overlay
  assert.equal(ctx.ui.overlay.hidden, true);
  assert.equal(ctx.body.classList.contains('journal-open'), false);
});

test('abandon sans trace : rien n\'est conservé de la séance en cours', async () => {
  const ctx = await boot();
  openSession(ctx);
  startSet(ctx, 80, 5); finishRest(ctx); // une série bien jouée, on repart en saisie

  pressKey('Escape'); // séance non terminée → confirmation demandée
  assert.equal(ctx.ui.confirm.hidden, false);
  assert.match(ctx.document.getElementById('confirm-session-label').textContent ?? '', /Pectoraux/);

  ctx.document.getElementById('confirm-discard').click(); // abandon sans trace
  assert.equal(ctx.ui.root.hidden, true, 'le runner se referme');
  assert.equal(ctx.ui.db().sessions.bench?.[todayIso()], undefined, 'les charges saisies non confirmées sont perdues');
});

test('la séance du jour apparaît dans le journal (régression filtre)', async () => {
  // Ce chemin était couvert seulement en écriture : db.sessions avait bien une
  // entrée, mais personne ne vérifiait qu'elle est affichée. archivedDates()
  // excluait alors `d !== today`, donc la séance qu'on vient de finir n'apparaissait jamais.
  const ctx = await boot({ sessions: { bench: { [todayIso()]: { date: todayIso(), sets: [{ weightKg: 80, reps: 6 }] } } } });

  const entries = ctx.ui.journalList.children;
  assert.equal(entries.length, 1, 'une séance datée d\'aujourd\'hui est dans le journal');
  entries[0].click();
  assert.equal(ctx.ui.overlay.hidden, false, 'son détail s\'ouvre aussi');
});

test('« Garder et fermer » conserve la séance enregistrée', async () => {
  const ctx = await boot();
  openSession(ctx);
  startSet(ctx, 70, 6); finishRest(ctx); // séries déjà loguées au fil de l'eau

  pressKey('Escape');
  ctx.document.getElementById('confirm-keep').click();

  assert.equal(ctx.ui.root.hidden, true);
  assert.ok(ctx.ui.db().sessions.bench?.[todayIso()], 'les séries déjà faites sont conservées');
});

test('le bundle dist existe (build avant les tests)', () => {
  assert.ok(fs.existsSync(BUNDLE), 'dist/client/ProgrammeSection.js — relancer via npm run test');
});
