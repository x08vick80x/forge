// Runtime du panneau Programme : journal des séances archivées + runner de
// séance interactive. Module client : bundle par vite-plugins/client-bundles.mjs
// (→ /client/ProgrammeSection.js), référencé depuis ProgrammeSection.astro.
//
// Contrat DOM : la structure vit dans les squelettes Astro (SessionRunner,
// JournalOverlay, RunnerConfirm, ProgrammeSessionCard). Ce module ne crée JAMAIS de
// nœud de structure : il lit des ids uniques via needId() (échec bruyant si le
// squelette et le script divergent), remplit du texte (textContent) et bascule
// des classes. Les listes réellement dynamiques (entrées du journal, lignes du
// récapitulatif) sont construites avec createElement — jamais en innerHTML.
// Les écouteurs sont branchés UNE fois à l'init : un changement de phase ne peut
// plus en perdre ni en dupliquer.

import type { ProgrammeSession, SetEffort, SetLog } from '@/types/training';
import type { SessionEntry } from '@/types/db';
import { effortLabel, isSetEffort } from '@/types/db';
import { needId, query } from '@/utils/dom';
import { todayIso, weekdayName } from '@/utils/dates';
import { getDb, latestSessionEntry, maxWeight, previousBestWeight, removeEntry, saveExerciseSets } from '@/utils/storage';

const SETS_PER_EXO = 3;
/** Pause par défaut : 1 min. Réglage ±10 s ; bornes affichées dans le squelette (10 s – 5 min). */
const DEFAULT_REST_MS = 60_000;
const MIN_REST_MS = 10_000;
const MAX_REST_MS = 300_000;

/** Formatage court des dates (sous-liste des exos, dernière charge). */
const DATE_FMT: Intl.DateTimeFormatOptions = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
/** Formatage long du jour, pour le journal et l'en-tête du panneau stats. */
const LONG_DATE_FMT: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };

/** Phases du runner : saisie d'une série, pause, fin de série, bilan final. */
type RunnerPhase = 'ready' | 'rest' | 'done' | 'recap';

/** Exercice mémorisé pour le récapitulatif de fin de séance. */
interface RecapEntry {
  key: string;
  name: string;
  sets: SetLog[];
}

/** Entrée journal (exercice + séance) pour une date donnée. */
interface JournalPair {
  exKey: string;
  entry: SessionEntry;
}

/** État complet d'une séance en cours (runtime, non partagé entre sections). */
interface RunnerState {
  /** La séance lancée. Attention : `day` n'existe plus dans le programme —
   *  les séances sont déplaçables selon le planning de l'utilisateur. */
  session: ProgrammeSession;
  exIdx: number;
  setIdx: number;
  phase: RunnerPhase;
  restMs: number;
  restTotal: number;
  restLeft: number;
  lastTick: number;
  paused: boolean;
  sets: SetLog[];
  log: RecapEntry[];
  effort: SetEffort;
  /** Clés d'exercices touchées aujourd'hui, pour l'abandon sans trace. */
  touchedKeys: Set<string>;
}

/** DB courante : toutes les sessions indexées exo → date → entrée. */
type SessionsByExo = Record<string, Record<string, SessionEntry>>;

/** Références DOM du squelette programme, résolues une seule fois à l'init. */
interface Ui {
  root: HTMLElement;
  sessionTitle: HTMLElement;
  closeBtn: HTMLButtonElement;
  footer: HTMLElement;
  mainBtn: HTMLButtonElement;
  /** Une section par phase ; la clé vient de data-phase (pas de dépendance à l'ordre du DOM). */
  stages: Record<RunnerPhase, HTMLElement>;
  readyProgress: HTMLElement;
  exerciseName: HTMLElement;
  targetChip: HTMLElement;
  stallBtn: HTMLButtonElement;
  weightInput: HTMLInputElement;
  repsInput: HTMLInputElement;
  effortList: HTMLElement;
  restProgress: HTMLElement;
  ringFill: HTMLElement;
  timer: HTMLElement;
  restOut: HTMLElement;
  restDec: HTMLButtonElement;
  restInc: HTMLButtonElement;
  pauseBtn: HTMLButtonElement;
  presets: HTMLElement;
  doneProgress: HTMLElement;
  doneName: HTMLElement;
  doneChip: HTMLElement;
  recapProgress: HTMLElement;
  recapTitle: HTMLElement;
  recapHint: HTMLElement;
  recapList: HTMLElement;
  journalList: HTMLElement;
  overlayRoot: HTMLElement;
  panelTitle: HTMLElement;
  panelDate: HTMLElement;
  panelSummary: HTMLElement;
  exList: HTMLElement;
  overlayClose: HTMLButtonElement;
  confirmRoot: HTMLElement;
  confirmLabel: HTMLElement;
  confirmKeep: HTMLButtonElement;
  confirmDiscard: HTMLButtonElement;
}

/** Formatage d'une date ISO en français, format court. */
function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', DATE_FMT);
}

/** Formatage long (« mardi 31 décembre »), pour le journal et les titres. */
function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', LONG_DATE_FMT);
}

/** Texte d'une série, pour le récapitulatif et l'overlay stats (« 60 kg × 8 · dur »). */
function formatSets(sets: readonly SetLog[]): string {
  return sets
    .map((s) => `${s.weightKg > 0 ? `${s.weightKg} kg` : '—'} × ${s.reps || '—'}${s.effort ? ` · ${effortLabel(s.effort)}` : ''}`)
    .join(' / ');
}

// Une séance avec des durs ou des échecs n'est pas une « séance facile ».
function isHardSession(efforts: readonly SetEffort[]): boolean {
  return efforts.some((e) => e === 'dur' || e === 'echec');
}

/** Nom lisible d'un exo depuis le programme embarqué. */
function exerciseName(programSessions: readonly ProgrammeSession[], key: string): string {
  for (const session of programSessions) {
    for (const ex of session.exercises) {
      if (ex.key === key) return ex.name;
    }
  }
  return key;
}

/** Scène d'une phase du runner : data-phase est la seule source de vérité. */
function stageEl(root: ParentNode, phase: RunnerPhase): HTMLElement {
  const el = root.querySelector<HTMLElement>(`section[data-phase="${phase}"]`);
  if (!el) throw new Error(`Scène « ${phase} » du runner absente : squelette et script désynchronisés.`);
  return el;
}

// ---------------------------------------------------------------------------
// Runtime du panneau. Tout vit dans initProgramme() : les fonctions internes
// sont des fermetures qui partagent l'état du runner, la DB courante et les
// références DOM résolues à l'init.
// ---------------------------------------------------------------------------

export function initProgramme(): void {
  const root = needId<HTMLElement>('session-runner');
  // `programSessions` et non `sessions` : le getter db ci-dessous s'appelle
  // déjà `sessions()` (historique exo → date). Un seul nom par concept.
  const programSessions: ProgrammeSession[] = JSON.parse(root.dataset.sessions || '[]') as ProgrammeSession[];

  const ui: Ui = {
    root,
    sessionTitle: needId<HTMLElement>('runner-session-title'),
    closeBtn: needId<HTMLButtonElement>('runner-close'),
    footer: needId<HTMLElement>('runner-footer'),
    mainBtn: needId<HTMLButtonElement>('runner-main'),
    stages: { ready: stageEl(root, 'ready'), rest: stageEl(root, 'rest'), done: stageEl(root, 'done'), recap: stageEl(root, 'recap') },
    readyProgress: needId<HTMLElement>('runner-ready-progress'),
    exerciseName: needId<HTMLElement>('runner-exercise-name'),
    targetChip: needId<HTMLElement>('runner-target-chip'),
    stallBtn: needId<HTMLButtonElement>('runner-stall'),
    weightInput: needId<HTMLInputElement>('runner-weight'),
    repsInput: needId<HTMLInputElement>('runner-reps'),
    effortList: needId<HTMLElement>('runner-effort-list'),
    restProgress: needId<HTMLElement>('runner-rest-progress'),
    ringFill: needId<HTMLElement>('runner-ring-fill'),
    timer: needId<HTMLElement>('runner-timer'),
    restOut: needId<HTMLElement>('runner-rest-out'),
    restDec: needId<HTMLButtonElement>('runner-rest-dec'),
    restInc: needId<HTMLButtonElement>('runner-rest-inc'),
    pauseBtn: needId<HTMLButtonElement>('runner-pause'),
    presets: needId<HTMLElement>('runner-presets'),
    doneProgress: needId<HTMLElement>('runner-done-progress'),
    doneName: needId<HTMLElement>('runner-done-name'),
    doneChip: needId<HTMLElement>('runner-done-chip'),
    recapProgress: needId<HTMLElement>('runner-recap-progress'),
    recapTitle: needId<HTMLElement>('runner-recap-title'),
    recapHint: needId<HTMLElement>('runner-recap-hint'),
    recapList: needId<HTMLElement>('runner-recap-list'),
    journalList: needId<HTMLElement>('journal-list'),
    overlayRoot: needId<HTMLElement>('journal-overlay'),
    panelTitle: needId<HTMLElement>('journal-panel-title'),
    panelDate: needId<HTMLElement>('journal-panel-date'),
    panelSummary: needId<HTMLElement>('journal-panel-summary'),
    exList: needId<HTMLElement>('journal-ex-list'),
    overlayClose: needId<HTMLButtonElement>('journal-close'),
    confirmRoot: needId<HTMLElement>('runner-confirm'),
    confirmLabel: needId<HTMLElement>('confirm-session-label'),
    confirmKeep: needId<HTMLButtonElement>('confirm-keep'),
    confirmDiscard: needId<HTMLButtonElement>('confirm-discard'),
  };

  /** La séance se logue sous la date du jour : le squelette n'a plus de champ date. */
  const sessionDate = (): string => todayIso();

  let state: RunnerState | null = null;
  let ringRaf: number | null = null; // décompte : requestAnimationFrame, jamais setTimeout

  function sessions(): SessionsByExo {
    return getDb().sessions;
  }

  // ---- Dernière charge par exercice (sous la liste des exos + pré-remplissage runner).

  function refreshLastCharges(): void {
    document.querySelectorAll('.exercise[data-exercise-key]').forEach((exercise) => {
      const lastEl = exercise.querySelector<HTMLElement>('[data-last]');
      if (!lastEl) return;
      const entry = latestSessionEntry(exercise.getAttribute('data-exercise-key') ?? '');
      if (!entry) {
        lastEl.textContent = '';
        return;
      }
      const best = maxWeight(entry.sets);
      lastEl.textContent = `${best > 0 ? `${best} kg · ` : ''}Dernière charge : ${shortDate(entry.date ?? '')}`;
    });
  }

  function saveSets(exKey: string, sets: SetLog[]): void {
    if (state) state.touchedKeys.add(exKey); // suivi pour l'abandon sans trace
    saveExerciseSets(exKey, sessionDate(), sets);
    refreshJournal(); // le journal suit les sauvegardes
  }

  // ---- Journal des séances archivées : liste cliquable + vue stats en overlay.

  /** Dates enregistrées : toutes, y compris celle du jour.
   * La spec est « liste récapitulative des derniers entraînements » ; exclure la
   * date du jour ne se voyait pas à l'usage (on enregistre sa séance puis on va
   * chercher l'historique pour rien). La saisie reste dans le runner tant qu'une
   * session n'est pas terminée ; ce qui doit apparaître ici, c'est tout ce qui a
   * été écrit. */
  function archivedDates(): string[] {
    const dates: string[] = [];
    for (const byDate of Object.values(sessions())) {
      for (const d of Object.keys(byDate)) {
        if (!dates.includes(d)) dates.push(d);
      }
    }
    return dates.sort().reverse();
  }

  function entriesForDate(date: string): JournalPair[] {
    const out: JournalPair[] = [];
    for (const [exKey, byDate] of Object.entries(sessions())) {
      const entry = byDate[date];
      if (entry) out.push({ exKey, entry });
    }
    return out;
  }

  /** Une entrée de journal est construite en DOM : pas de HTML injecté. */
  function buildJournalEntry(date: string, items: JournalPair[]): HTMLElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'programme__journal-entry';
    btn.dataset.date = date;

    const dayEl = document.createElement('span');
    dayEl.className = 'journal__entry-day';
    dayEl.textContent = weekdayName(date); // majuscules, comme l'affichage demandé

    const setsCount = items.reduce((n, it) => n + (it.entry.sets?.length ?? 0), 0);
    const bestDay = items.length ? Math.max(0, ...items.map((it) => maxWeight(it.entry.sets))) : 0;

    // <p> dans un <button> est du HTML invalide : on reste sur du contenu phrastique.
    const metaEl = document.createElement('span');
    metaEl.className = 'journal__entry-meta';
    metaEl.textContent = `${longDate(date)} · ${items.length} exo${items.length > 1 ? 's' : ''} · ${setsCount} série${setsCount > 1 ? 's' : ''}${bestDay ? ` · max ${bestDay} kg` : ''}`;

    btn.append(dayEl, metaEl);
    btn.addEventListener('click', () => openJournalSession(date));
    return btn;
  }

  function refreshJournal(): void {
    ui.journalList.replaceChildren(); // on repart de zéro sans réinjecter du HTML
    const dates = archivedDates();
    if (!dates.length) {
      const hint = document.createElement('p');
      hint.className = 'programme__hint';
      hint.textContent = "Aucune séance archivée pour l'instant — une entrée apparaît ici dès qu'une séance est enregistrée.";
      ui.journalList.append(hint);
      return;
    }
    for (const d of dates) ui.journalList.append(buildJournalEntry(d, entriesForDate(d)));
  }

  /** Vue stats d'une séance archivée : le squelette de JournalOverlay est ouvert par le script. */
  function openJournalSession(date: string): void {
    const items = entriesForDate(date);
    if (!items.length) return;

    ui.panelTitle.textContent = weekdayName(date);
    ui.panelDate.textContent = `Séance du ${longDate(date)}`;
    const setsCount = items.reduce((n, it) => n + (it.entry.sets?.length ?? 0), 0);
    const bestDay = Math.max(0, ...items.map((it) => maxWeight(it.entry.sets)));
    ui.panelSummary.textContent = `${items.length} exercices · ${setsCount} séries · charge max du jour ${bestDay ? `${bestDay} kg` : '—'}`;

    for (const { exKey, entry } of items) {
      const item = document.createElement('div');
      item.className = 'journal-overlay__exercise-item';

      const name = document.createElement('p');
      name.className = 'journal-overlay__exercise-name';
      name.textContent = exerciseName(programSessions, exKey);

      const sets = document.createElement('p');
      sets.className = 'journal-overlay__exercise-sets';
      sets.textContent = formatSets(entry.sets ?? []);

      item.append(name, sets);
      ui.exList.append(item);
    }

    ui.overlayRoot.hidden = false;
    document.body.classList.add('journal-open'); // on verrouille le scroll sous l'overlay
  }

  function closeJournal(): void {
    ui.overlayRoot.hidden = true;
    ui.exList.replaceChildren();
    document.body.classList.remove('journal-open');
  }

  // ---- Runner interactif : overlay plein écran, exo par exo, pauses réglables.

  function openSession(sessionId: string): void {
    const session = programSessions.find((s) => s.id === sessionId);
    if (!session || !session.exercises.length) return;
    state = {
      session,
      exIdx: 0,
      setIdx: 0,
      phase: 'ready',
      restMs: DEFAULT_REST_MS,
      restTotal: DEFAULT_REST_MS,
      restLeft: DEFAULT_REST_MS,
      lastTick: 0,
      paused: false,
      sets: [],
      log: [],
      effort: 'normal',
      touchedKeys: new Set(),
    };
    ui.root.hidden = false;
    document.body.classList.add('runner-open');
    syncUi();
  }

  function closeRunner(): void {
    stopRest();
    hideConfirm();
    state = null;
    ui.root.hidden = true;
    document.body.classList.remove('runner-open');
  }

  /** Fermeture : confirmation à deux choix — garder ce qui est enregistré, ou rien. */
  function requestClose(): void {
    if (!state) { closeRunner(); return; } // séance terminée : on ferme sans boîte
    if (!ui.confirmRoot.hidden) return; // la boîte est déjà ouverte
    ui.confirmLabel.textContent = state.session.label;
    ui.confirmRoot.hidden = false;
  }

  function hideConfirm(): void {
    ui.confirmRoot.hidden = true;
  }

  /** Abandon : on retire du journal les entrées du jour touchées par cette séance. */
  function abandonAndClose(): void {
    const today = sessionDate();
    if (state) {
      for (const exKey of state.touchedKeys) removeEntry(exKey, today);
    }
    refreshJournal();
    closeRunner();
  }

  /** Point : si la charge max n'a pas bougé sur les dernières séances (jusqu'à 5), on pousse vers le haut. */
  function stallWeight(exKey: string): { weightKg: number; nSessions: number } | null {
    const today = sessionDate();
    const byDate = sessions()[exKey] ?? {};
    const dates = Object.keys(byDate)
      .filter((d) => d !== today)
      .sort()
      .reverse() // plus récentes d'abord
      .slice(0, 5);
    if (dates.length < 2) return null; // pas assez d'historique
    const weights = dates.map((d) => maxWeight(byDate[d]?.sets ?? [])).filter((w) => w > 0);
    if (weights.length < 2 || new Set(weights).size !== 1) return null;
    return { weightKg: weights[0], nSessions: weights.length };
  }

  /** Pré-remplit la scène « ready » : charges de la dernière séance + suggestion si plateau. */
  function fillReadyStage(exIndex: number): void {
    const ex = state?.session.exercises[exIndex];
    if (!ex) return;

    // Squelette prêt, donc inputs vidés : on repart de zéro à chaque série.
    ui.weightInput.value = '';
    ui.repsInput.value = '';
    const last = (latestSessionEntry(ex.key)?.sets ?? []).at(-1);
    if (last) {
      if (last.weightKg > 0) ui.weightInput.value = String(last.weightKg);
      if (last.reps > 0) ui.repsInput.value = String(last.reps);
    }

    const stall = stallWeight(ex.key);
    if (stall) {
      ui.stallBtn.dataset.stallWeight = String(stall.weightKg);
      ui.stallBtn.textContent = `⚡ Charge figée à ${stall.weightKg} kg sur les ${stall.nSessions} dernières séances. Plus haut aujourd'hui ?`;
      ui.stallBtn.hidden = false;
    } else {
      ui.stallBtn.dataset.stallWeight = '';
      ui.stallBtn.textContent = '';
      ui.stallBtn.hidden = true;
    }
  }

  /** Synchronise la scène visible : seule phase non masquée, textes du squelette. */
  function syncUi(): void {
    if (!state) return;
    const st: RunnerState = state; // figé non-null pour les accès synchrones
    const ex = st.session.exercises[st.exIdx];
    const nEx = st.session.exercises.length;
    if (!ex) return; // état incohérent : on n'affiche pas une série orpheline

    for (const phase of Object.keys(ui.stages) as RunnerPhase[]) {
      ui.stages[phase].hidden = phase !== st.phase;
    }
    // Pas de bouton principal pendant la pause : son rôle est déjà pris dans la scène.
    ui.footer.hidden = st.phase === 'rest';

    ui.sessionTitle.textContent = st.session.label;

    if (st.phase === 'ready') {
      ui.readyProgress.textContent = `EXERCICE ${st.exIdx + 1} / ${nEx} · SÉRIE ${st.setIdx + 1} / ${SETS_PER_EXO}`;
      ui.exerciseName.textContent = ex.name;
      ui.targetChip.textContent = ex.target;
      ui.mainBtn.textContent = '▶ Démarrer la série';
      fillReadyStage(st.exIdx);
    } else if (st.phase === 'rest') {
      ui.restProgress.textContent = `EXERCICE ${st.exIdx + 1} / ${nEx} · SÉRIE ${st.setIdx} / ${SETS_PER_EXO} ✓`;
      ui.pauseBtn.textContent = st.paused ? '▶ Reprendre' : '⏸ Pause / Reprendre';
    } else if (st.phase === 'done') {
      ui.doneProgress.textContent = `EXERCICE ${st.exIdx + 1} / ${nEx} ✓ · ${SETS_PER_EXO}/${SETS_PER_EXO} séries`;
      ui.doneName.textContent = `${ex.name} terminé !`;
      ui.doneChip.textContent = `Charges : ${st.sets.map((s) => `${s.weightKg || '—'}×${s.reps}`).join(' · ')}`;
      ui.mainBtn.textContent = st.exIdx === nEx - 1 ? '✓ Terminer la séance' : '→ Exo suivant';
    } else {
      ui.recapProgress.textContent = `SÉANCE TERMINÉE · ${nEx} exercices`;
      ui.recapTitle.textContent = st.session.label;
      fillRecapStage();
      ui.mainBtn.textContent = "✓ C'est dans le journal";
    }

    syncEffortChips();
    syncRestPresets();
  }

  /** Boutons de ressenti du squelette : une classe + aria-pressed, rien d'autre. */
  function syncEffortChips(): void {
    if (!state) return;
    const current = state.effort; // narrowed avant les closures du forEach
    ui.effortList.querySelectorAll('.runner__effort-chip').forEach((chip) => {
      const selected = chip.getAttribute('data-effort') === current;
      chip.classList.toggle('is-selected', selected);
      chip.setAttribute('aria-pressed', String(selected));
    });
  }

  /** Préréglages de pause du squelette : « actif » = la durée en cours. */
  function syncRestPresets(): void {
    if (!state) return;
    const { restTotal, phase, restMs } = state; // narrowed avant les closures
    ui.presets.querySelectorAll('.runner__rest-preset').forEach((btn) => {
      const ms = Number(btn.getAttribute('data-rest'));
      const active = ms === restTotal || (phase !== 'rest' && ms === restMs);
      btn.classList.toggle('is-active', active);
    });
  }

  function setEffort(effort: SetEffort): void {
    if (!state) return;
    state.effort = effort;
    syncEffortChips();
  }

  function startSet(): void {
    if (!state || state.phase !== 'ready') return;
    const ex = state.session.exercises[state.exIdx];
    if (!ex) return;
    const weight = Number(ui.weightInput.value);
    const reps = Number(ui.repsInput.value);
    if (!(weight > 0 && reps > 0)) {
      ui.weightInput.focus(); // charge ou reps manquantes : on reste à la saisie
      return;
    }
    state.sets.push({ weightKg: weight, reps, effort: state.effort });
    startRest();
  }

  function togglePause(): void {
    if (!state || state.phase !== 'rest') return;
    state.paused = !state.paused;
    ui.pauseBtn.textContent = pausedLabel(state.paused);
    if (!state.paused && ringRaf === null) ringRaf = requestAnimationFrame(tickRing);
  }

  function pausedLabel(paused: boolean): string {
    return paused ? '▶ Reprendre' : '⏸ Pause / Reprendre';
  }

  /** Réglage manuel de la pause : les préréglages ne doivent plus être marqués actifs. */
  function adjustRest(deltaMs: number): void {
    if (!state || state.phase !== 'rest') return;
    const left = Math.min(MAX_REST_MS, Math.max(MIN_REST_MS, state.restLeft + deltaMs));
    state.restTotal = Math.min(MAX_REST_MS, Math.max(state.restLeft, left)); // l'anneau part de la totale courante
    state.restLeft = left;
    renderRestUi();
    ui.presets.querySelectorAll('.runner__rest-preset').forEach((c) => c.classList.remove('is-active'));
  }

  /** Préréglage : repart de zéro sur la durée choisie ; l'anneau reste exact. */
  function setRestPreset(ms: number): void {
    if (!state || state.phase !== 'rest') return;
    const clamped = Math.min(MAX_REST_MS, Math.max(MIN_REST_MS, ms));
    state.restMs = clamped; // la prochaine pause repartira de ce choix
    state.restTotal = clamped;
    state.restLeft = clamped;
    syncUi();
  }

  function startRest(): void {
    if (!state) return;
    state.phase = 'rest';
    state.restTotal = state.restMs;
    state.restLeft = state.restMs;
    state.lastTick = performance.now();
    syncUi();
    renderRestUi();
    ringRaf = requestAnimationFrame(tickRing);
  }

  /** Décompte piloté par le temps écoulé entre deux frames : pause et réglages restent exacts. */
  function tickRing(): void {
    if (!state || state.phase !== 'rest') { ringRaf = null; return; }
    const now = performance.now();
    if (!state.paused) state.restLeft = Math.max(0, state.restLeft - (now - state.lastTick));
    state.lastTick = now;
    renderRestUi();
    if (state.restLeft === 0) { endRest(); return; }
    ringRaf = requestAnimationFrame(tickRing);
  }

  /** Anneau + chrono. La géométrie vient du squelette (r du circle), jamais d'une constante dupliquée ici. */
  function renderRestUi(): void {
    if (!state) return;
    const r = Number(ui.ringFill.getAttribute('r'));
    const circumference = Number.isFinite(r) && r > 0 ? 2 * Math.PI * r : 0;
    const left = Math.max(0, state.restLeft);
    ui.ringFill.style.strokeDasharray = String(circumference);
    ui.ringFill.style.strokeDashoffset = String((circumference * (left / Math.max(state.restTotal, 1))).toFixed(2));

    if (left > 0) {
      const s = Math.ceil(left / 1000);
      ui.timer.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }
    ui.restOut.textContent = `${Math.round(left / 1000)} s`;
  }

  function endRest(): void {
    if (!state || state.phase !== 'rest') return;
    stopRest();
    const ex = state.session.exercises[state.exIdx];
    if (!ex) return;
    // Sauvegarde l'exo au fil de l'eau : rien ne se perd si on ferme en pleine séance.
    saveSets(ex.key, state.sets.slice());
    refreshLastCharges();
    state.setIdx += 1;
    // Objectif de séries atteint : plus de saisie, place au bouton d'enchaînement.
    state.phase = state.setIdx >= SETS_PER_EXO ? 'done' : 'ready';
    syncUi();
  }

  function stopRest(): void {
    if (ringRaf !== null) { cancelAnimationFrame(ringRaf); ringRaf = null; }
  }

  function finishExercise(): void {
    if (!state) return;
    const ex = state.session.exercises[state.exIdx];
    if (!ex) return;
    saveSets(ex.key, state.sets.slice());
    refreshLastCharges();
    // Mémorise cet exo pour le récapitulatif affiché en fin de séance.
    state.log.push({ key: ex.key, name: ex.name, sets: state.sets.slice() });
    if (state.exIdx === state.session.exercises.length - 1) {
      state.phase = 'recap';
    } else {
      state.exIdx += 1;
      state.setIdx = 0;
      state.sets = [];
      state.effort = 'normal';
      state.phase = 'ready';
    }
    syncUi();
  }

  // ---- Récapitulatif de fin de séance : charge du jour vs meilleur historique (hors jour même).

  function fillRecapStage(): void {
    if (!state) return;
    ui.recapList.replaceChildren();
    const today = sessionDate();

    // Hint « journée facile » : aucune série dure ou à l'échec ce jour-là.
    const efforts: SetEffort[] = state.log.flatMap((it) => it.sets.map((s) => s.effort)).filter((e): e is SetEffort => Boolean(e));
    ui.recapHint.textContent = 'Ressenti léger ce jour-là — vise une charge supérieure la prochaine séance.';
    ui.recapHint.hidden = !(efforts.length > 0 && !isHardSession(efforts));

    state.log.forEach((item, i) => {
      const best = maxWeight(item.sets);
      const prev = previousBestWeight(item.key, today);
      const hasHistory = Object.keys(sessions()[item.key] ?? {}).some((d) => d !== today);

      const row = document.createElement('div');
      row.className = 'runner__recap-item';

      const num = document.createElement('span');
      num.className = 'recap-row__num';
      num.textContent = String(i + 1).padStart(2, '0');

      const body = document.createElement('div');
      body.className = 'recap-row__body';
      const head = document.createElement('div');
      head.className = 'recap-row__head';
      const nameEl = document.createElement('p');
      nameEl.className = 'recap-row__name';
      nameEl.textContent = item.name;
      head.append(nameEl);

      // Badge PR : première séance de cet exo, ou charge battue face à l'historique.
      let badge: HTMLElement | null = null;
      let deltaText = '';
      if (!hasHistory && best > 0) {
        badge = document.createElement('span');
        badge.className = 'runner__recap-pr runner__recap-pr--first';
        badge.textContent = '1ʳᵉ séance';
      } else if (prev > 0 && best > prev) {
        badge = document.createElement('span');
        badge.className = 'runner__recap-pr';
        badge.setAttribute('title', 'Nouveau record personnel');
        badge.textContent = 'ALL-TIME PR';
        deltaText = `+${best - prev} kg vs ${prev} kg`;
      }
      if (badge) {
        row.classList.add('runner__recap-item--pr');
        head.append(badge);
      }

      const stats = document.createElement('p');
      stats.className = 'runner__recap-stats';
      stats.textContent = best > 0 ? `${best} kg × ${item.sets.map((s) => s.reps || '—').join(' / ')}` : 'aucune charge enregistrée';
      if (best <= 0) stats.classList.add('runner__recap-stats--empty');

      body.append(head, stats);
      if (deltaText) {
        const delta = document.createElement('p');
        delta.className = 'runner__recap-delta';
        delta.textContent = deltaText;
        body.append(delta);
      }

      row.append(num, body);
      ui.recapList.append(row);
    });
  }

  // ---- Câblage : une seule fois. Aucun écouteur n'est rebranché à chaque phase.

  // Un bouton « Lancer la séance » par carte de séance (rendu par ProgrammeSessionCard).
  document.querySelectorAll('.programme__start[data-session]').forEach((btn) => {
    btn.addEventListener('click', () => openSession(btn.getAttribute('data-session') ?? '')); // Element n'a pas dataset
  });

  ui.closeBtn.addEventListener('click', requestClose);
  // Bouton principal : son rôle dépend de la phase courante (squelette statique).
  ui.mainBtn.addEventListener('click', () => {
    if (!state) return;
    if (state.phase === 'ready') startSet();
    else if (state.phase === 'done') finishExercise();
    else if (state.phase === 'recap') closeRunner();
  });

  ui.stallBtn.addEventListener('click', () => {
    const suggested = Number(ui.stallBtn.getAttribute('data-stall-weight')); // pas de dataset sur Element
    if (!(suggested > 0)) return;
    ui.weightInput.value = String(suggested + 2.5); // viser une charge supérieure
    ui.repsInput.focus();
  });

  ui.effortList.querySelectorAll('.runner__effort-chip').forEach((chip) => {
    const key = chip.getAttribute('data-effort') ?? 'normal'; // data attribué au squelette
    chip.addEventListener('click', () => setEffort(isSetEffort(key) ? key : 'normal'));
  });

  ui.restDec.addEventListener('click', () => adjustRest(-10_000));
  ui.restInc.addEventListener('click', () => adjustRest(10_000));
  ui.pauseBtn.addEventListener('click', togglePause);
  ui.presets.querySelectorAll('.runner__rest-preset').forEach((btn) => {
    const ms = Number(btn.getAttribute('data-rest')) || DEFAULT_REST_MS;
    btn.addEventListener('click', () => setRestPreset(ms)); // pas de dataset sur Element
  });

  // Journal : fermeture du bouton ✕ du squelette et clic en dehors de la carte.
  ui.overlayClose.addEventListener('click', closeJournal);
  ui.overlayRoot.addEventListener('click', (ev) => {
    if (ev.target === ui.overlayRoot) closeJournal(); // clic en dehors de la carte
  });

  // Confirmation : garder ce qui est enregistré, ou abandon sans trace ; hors carte = annuler.
  ui.confirmKeep.addEventListener('click', closeRunner);
  ui.confirmDiscard.addEventListener('click', abandonAndClose);
  ui.confirmRoot.addEventListener('click', (ev) => {
    if (ev.target === ui.confirmRoot) hideConfirm();
  });

  // Échap ferme le runner ou les stats ; Espace = action principale du runner.
  window.addEventListener('keydown', (ev: KeyboardEvent) => {
    if (!ui.root.hidden) {
      if (ev.key === 'Escape') {
        if (!ui.confirmRoot.hidden) hideConfirm(); else requestClose();
        return;
      }
      if (ev.code === 'Space') {
        ev.preventDefault();
        if (state && state.phase === 'rest') togglePause(); // pas de bouton principal pendant la pause
        else ui.mainBtn.click();
        return;
      }
      return;
    }
    if (!ui.overlayRoot.hidden && ev.key === 'Escape') closeJournal();
  });

  refreshLastCharges();
  refreshJournal();
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initProgramme();
