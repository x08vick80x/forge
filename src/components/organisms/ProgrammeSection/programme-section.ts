// Runtime du panneau Programme : journal des séances archivées + runner de
// séance interactive. Module client : bundle par vite-plugins/client-bundles.mjs
// (→ /client/programme-section.js), référencé depuis le template.

import type { ProgramDay, SetEffort, SetLog } from '@/types/training';
import type { SessionEntry } from '@/types/db';
import { EFFORT_LABELS, effortLabel } from '@/types/db';
import { escapeHtml as esc, query } from '@/utils/dom';
import { todayIso } from '@/utils/dates';
import { getDb, latestSessionEntry, maxWeight, previousBestWeight, removeEntry, saveExerciseSets } from '@/utils/storage';

const SETS_PER_EXO = 3;
const RING_R = 45;
const RING_C = 2 * Math.PI * RING_R;
/** Pause par défaut : 1 min. Présélection + réglage ±10 s (bornes 10 s – 5 min). */
const DEFAULT_REST_MS = 60_000;
const REST_PRESETS: readonly number[] = [60_000, 90_000, 120_000, 180_000, 300_000];

const DATE_FMT: Intl.DateTimeFormatOptions = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
const JOURNAL_DATE_FMT: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
/** Libellés des jours du journal, majuscules comme l'affichage demandé. */
const WEEKDAYS_FR_UPPER: readonly string[] = ['DIMANCHE', 'LUNDI', 'MARDI', 'MERCREDI', 'JEUDI', 'VENDREDI', 'SAMEDI'];

/** Phases du runner : saisie d'une série, pause, fin de série, bilan final. */
type RunnerPhase = 'ready' | 'rest' | 'done' | 'recap';

/** Exercice mémorisé pour le récapitulatif de fin de séance. */
interface RecapEntry {
  key: string;
  name: string;
  sets: SetLog[];
}

/** État complet d'une séance en cours (runtime, non partagé entre sections). */
interface RunnerState {
  day: ProgramDay;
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

/** Entrée journal (exercice + séance du jour) pour une date donnée. */
interface JournalPair {
  exKey: string;
  entry: SessionEntry;
}

/** DB courante : toutes les sessions indexées exo → date → entrée. */
type SessionsByExo = Record<string, Record<string, SessionEntry>>;

// Une journée avec des durs ou des échecs n'est pas une « journée facile ».
function isHardDay(efforts: readonly SetEffort[]): boolean {
  return efforts.some((e) => e === 'dur' || e === 'echec');
}

/** Nom lisible d'un exo depuis le programme embarqué. */
function exerciseName(days: readonly ProgramDay[], key: string): string {
  for (const day of days) {
    for (const ex of day.exercises) {
      if (ex.key === key) return ex.name;
    }
  }
  return key;
}

/**
 * Runtime du panneau Programme. Les fonctions interne sont des fermetures :
 * elles partagent l'état du runner, la DB courante et les références DOM.
 */
export function initProgramme(): void {
  const rootEl = query<HTMLElement>('session-runner');
  if (!rootEl) return; // pas de runner sur cette page
  /** Runner garanti présent : type non-null pour tous les contextes (closures compris). */
  const root: HTMLElement = rootEl;

  const days: ProgramDay[] = JSON.parse(root.dataset.days || '[]') as ProgramDay[];
  const dateInput = query<HTMLInputElement>('session-date');
  if (dateInput) dateInput.value = todayIso();
  const sessionDate = (): string => dateInput?.value || todayIso();

  let state: RunnerState | null = null;
  let ringRaf: number | null = null; // décompte : requestAnimationFrame, jamais setTimeout

  /** DB courante (sessions live), gardé typé. */
  function sessions(): SessionsByExo {
    return getDb().sessions;
  }

  // ---- Dernière charge par exercice (affichage sous le listing + pré-remplissage runner)

  function refreshLastCharges(): void {
    document.querySelectorAll('.exercise[data-exercise-key]').forEach((exercise) => {
      const exKey = exercise.getAttribute('data-exercise-key') ?? '';
      const entry = latestSessionEntry(exKey);
      const lastEl = exercise.querySelector('[data-last]');
      if (!lastEl) return;
      if (!entry) { lastEl.textContent = ''; return; }
      const best = maxWeight(entry.sets);
      const when = new Date(entry.date + 'T12:00:00').toLocaleDateString('fr-FR', DATE_FMT);
      lastEl.textContent = `${best > 0 ? `${best} kg · ` : ''}Dernière charge : ${when}`;
    });
  }

  function saveSets(exKey: string, sets: SetLog[]): void {
    if (state) state.touchedKeys.add(exKey); // suivi pour l'abandon sans trace
    saveExerciseSets(exKey, sessionDate(), sets);
    refreshJournal(); // le journal suit les sauvegardes
  }

  // ---- Journal des séances archivées : liste cliquable + vue stats en overlay.

  function weekdayLabel(iso: string): string {
    return WEEKDAYS_FR_UPPER.at(new Date(iso + 'T12:00:00').getDay()) ?? iso;
  }

  /** Toutes les dates enregistrées autre que celle sélectionnée = séances archivées. */
  function archivedDates(): string[] {
    const today = sessionDate();
    const dates: string[] = [];
    for (const exKey of Object.keys(sessions())) {
      for (const d of Object.keys(sessions()[exKey] ?? {})) {
        if (d !== today && !dates.includes(d)) dates.push(d);
      }
    }
    return dates.sort().reverse(); // plus récente en premier
  }

  function entriesForDate(date: string): JournalPair[] {
    const out: JournalPair[] = [];
    for (const [exKey, byDate] of Object.entries(sessions())) {
      const entry = byDate[date];
      if (entry) out.push({ exKey, entry });
    }
    return out;
  }

  function refreshJournal(): void {
    const list = query<HTMLElement>('journal-list');
    if (!list) return;
    const dates = archivedDates();
    if (!dates.length) {
      list.innerHTML = '<p class="programme__hint">Aucune séance archivée pour l\'instant — une entrée apparaît ici dès qu\'une séance est enregistrée.</p>';
      return;
    }
    list.innerHTML = dates.map((d) => {
      const items = entriesForDate(d);
      const setsCount = items.reduce((n, it) => n + (it.entry.sets?.length ?? 0), 0);
      const bestDay = Math.max(0, ...items.map((it) => maxWeight(it.entry.sets)));
      return `<button type="button" class="journal__entry" data-date="${esc(d)}">
        <span class="journal__entry-day">${weekdayLabel(d)}</span>
        <span class="journal__entry-meta">${new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', JOURNAL_DATE_FMT)} · ${items.length} exos · ${setsCount} séries${bestDay ? ` · max ${bestDay} kg` : ''}</span>
      </button>`;
    }).join('');
    list.querySelectorAll('.journal__entry').forEach((btn) => {
      btn.addEventListener('click', () => openJournalSession(btn.getAttribute('data-date') ?? ''));
    });
  }

  /** Vue stats d'une séance archivée, dans un overlay au-dessus de la page. */
  function openJournalSession(date: string): void {
    const items = entriesForDate(date);
    if (!items.length) return;
    const overlay = query<HTMLElement>('journal-overlay');
    if (!overlay) return;
    const setsCount = items.reduce((n, it) => n + (it.entry.sets?.length ?? 0), 0);
    const bestDay = Math.max(0, ...items.map((it) => maxWeight(it.entry.sets)));
    const exosHtml = items.map(({ exKey, entry }) => {
      const sets = (entry.sets ?? [])
        .map((s) => `${s.weightKg ? `${s.weightKg} kg` : '—'} × ${s.reps || '—'}${s.effort ? ` · ${effortLabel(s.effort)}` : ''}`)
        .join(' / ');
      return `<div class="journal__exos-item">
        <p class="journal__exos-name">${esc(exerciseName(days, exKey))}</p>
        <p class="journal__exos-sets">${esc(sets)}</p>
      </div>`;
    }).join('');

    overlay.innerHTML = `<div class="journal__panel">
      <div class="journal__panel-head">
        <p class="journal__panel-title">${weekdayLabel(date)}</p>
        <button type="button" class="journal__close" aria-label="Fermer les stats">✕</button>
      </div>
      <p class="journal__panel-date">Séance du ${new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', JOURNAL_DATE_FMT)}</p>
      <p class="journal__panel-summary">${items.length} exercices · ${setsCount} séries · charge max du jour ${bestDay ? `${bestDay} kg` : '—'}</p>
      <div class="journal__exos">${exosHtml}</div>
    </div>`;
    overlay.hidden = false;
    document.body.classList.add('journal-open');
    overlay.querySelector('.journal__close')?.addEventListener('click', closeJournal);
    // Clic en dehors du panneau : on referme.
    overlay.onclick = (ev: Event) => { if (ev.target === overlay) closeJournal(); };
  }

  function closeJournal(): void {
    const overlay = query<HTMLElement>('journal-overlay');
    if (overlay) { overlay.hidden = true; overlay.innerHTML = ''; }
    document.body.classList.remove('journal-open');
  }

  // ---- Runner interactif : overlay plein écran, exo par exo, pauses réglables.

  function openDay(dayId: string): void {
    const day = days.find((d) => d.id === dayId);
    if (!day) return;
    state = {
      day,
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
    root.hidden = false;
    document.body.classList.add('runner-open');
    render();
  }

  function closeRunner(): void {
    stopRest();
    hideConfirm();
    state = null;
    root.hidden = true;
    document.body.classList.remove('runner-open');
  }

  /** Fermeture : confirmation à deux choix — garder ce qui est enregistré, ou rien. */
  function requestClose(): void {
    const confirmEl = query<HTMLElement>('runner-confirm');
    if (!state) { closeRunner(); return; } // séance terminée : on ferme sans boîte
    if (!confirmEl) { closeRunner(); return; }
    if (!confirmEl.hidden) return; // la boîte est déjà ouverte
    confirmEl.innerHTML = `<div class="runner-confirm__card" role="dialog" aria-label="Fermer la séance">
      <p class="runner-confirm__title">Fermer cette séance ?</p>
      <p class="runner-confirm__text">${esc(state.day.label)} — les séries déjà terminées sont enregistrées au fil de l'eau. Abandonner efface les charges saisies aujourd'hui dans le journal.</p>
      <div class="runner-confirm__actions">
        <button type="button" id="confirm-keep" class="runner-confirm__keep">✓ Garder et fermer</button>
        <button type="button" id="confirm-discard" class="runner-confirm__discard">✕ Ne pas enregistrer</button>
      </div>
    </div>`;
    confirmEl.hidden = false;
    confirmEl.querySelector('#confirm-keep')?.addEventListener('click', closeRunner);
    confirmEl.querySelector('#confirm-discard')?.addEventListener('click', abandonAndClose);
    // Clic en dehors de la carte : on annule la demande (on garde la séance).
    confirmEl.onclick = (ev: Event) => { if (ev.target === confirmEl) hideConfirm(); };
  }

  function hideConfirm(): void {
    const confirmEl = query<HTMLElement>('runner-confirm');
    if (confirmEl) { confirmEl.hidden = true; confirmEl.innerHTML = ''; }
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

  function stallHint(exKey: string): string {
    const st = stallWeight(exKey);
    if (!st) return '';
    return `<button type="button" class="runner__stall" data-stall-weight="${st.weightKg}" aria-label="Charge figée — viser plus lourd">
      ⚡ Charge figée à ${st.weightKg} kg sur les ${st.nSessions} dernières séances. Plus haut aujourd'hui ?
    </button>`;
  }

  function latestPrefill(exKey: string): { weightKg: string; reps: string } {
    const entry = latestSessionEntry(exKey);
    const last = (entry?.sets ?? []).at(-1);
    return {
      weightKg: last?.weightKg ? String(last.weightKg) : '',
      reps: last?.reps ? String(last.reps) : '',
    };
  }

  function render(): void {
    if (!state) return;
    const st: RunnerState = state; // figé non-null pour les accès synchrones
    const ex = st.day.exercises[st.exIdx];
    if (!ex) return; // état incohérent : on ne rend pas une série orpheline
    const nEx = st.day.exercises.length;
    const prefill = latestPrefill(ex.key);
    let body = '';

    if (st.phase === 'ready') {
      body = `<div class="runner__stage">
        <p class="runner__progress">EXERCICE ${st.exIdx + 1} / ${nEx} · SÉRIE ${st.setIdx + 1} / ${SETS_PER_EXO}</p>
        <h2 class="runner__exercise-name">${esc(ex.name)}</h2>
        <span class="runner__chip">${esc(ex.target)}</span>
        ${stallHint(ex.key)}
        <div class="runner__sets">
          <label class="sr-only" for="runner-weight">Série ${st.setIdx + 1} — kg</label>
          <input id="runner-weight" type="number" step="2.5" inputmode="decimal" placeholder="kg" value="${esc(prefill.weightKg)}" />
          <span class="runner__sets-x">×</span>
          <label class="sr-only" for="runner-reps">Série ${st.setIdx + 1} — reps</label>
          <input id="runner-reps" type="number" step="1" inputmode="numeric" placeholder="reps" value="${esc(prefill.reps)}" />
        </div>
        <div class="runner__effort">
          <p class="runner__effort-label">Ressenti de cette série</p>
          <div class="effort-chips" role="group" aria-label="Ressenti de la série">
            ${EFFORT_LABELS.map(([k, label]) => `<button type="button" class="effort-chip effort-chip--${k}${st.effort === k ? ' is-selected' : ''}" data-effort="${k}" aria-pressed="${String(st.effort === k)}">${label}</button>`).join('')}
          </div>
        </div>
        <p class="runner__phase">Saisis ta charge, puis lance la série</p>
      </div>`;
    } else if (st.phase === 'rest') {
      body = `<div class="runner__stage">
        <p class="runner__progress">EXERCICE ${st.exIdx + 1} / ${nEx} · SÉRIE ${st.setIdx} / ${SETS_PER_EXO} ✓</p>
        <h2 class="runner__exercise-name">Pause</h2>
        <div class="runner__ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle class="runner__ring-track" cx="50" cy="50" r="${RING_R}" />
            <circle id="runner-ring-fill" class="runner__ring-fill" cx="50" cy="50" r="${RING_R}" style="stroke-dasharray:${RING_C}"></circle>
          </svg>
          <output class="runner__timer" id="runner-timer">--:--</output>
        </div>
        <div class="runner__controls">
          <p class="runner__rest-label">Pause — ta pause, ton rythme (10 s à 5 min)</p>
          <div class="runner__presets" role="group" aria-label="Durée de la pause">
            ${REST_PRESETS.map((ms) => {
              const label = ms >= 60_000
                ? `${Math.floor(ms / 60_000)} min${ms % 60_000 ? ` ${Math.round((ms % 60_000) / 1000)} s` : ''}`.trim()
                : `${Math.round(ms / 1000)} s`;
              const active = st.restTotal === ms || (st.phase !== 'rest' && st.restMs === ms) ? ' is-active' : '';
              return `<button type="button" class="rest-preset${active}" data-rest="${ms}">${label}</button>`;
            }).join('')}
          </div>
          <div class="runner__rest">
            <button type="button" id="runner-rest-dec" aria-label="−10 secondes">−10 s</button>
            <output id="runner-rest-out">${Math.max(0, Math.round(st.restLeft / 1000))} s</output>
            <button type="button" id="runner-rest-inc" aria-label="+10 secondes">+10 s</button>
          </div>
          <button type="button" class="runner__btn runner__btn--ghost" id="runner-pause">⏸ Pause / Reprendre</button>
        </div>
      </div>`;
    } else if (st.phase === 'done') {
      body = `<div class="runner__stage">
        <p class="runner__progress">EXERCICE ${st.exIdx + 1} / ${nEx} ✓ · ${SETS_PER_EXO}/${SETS_PER_EXO} séries</p>
        <h2 class="runner__exercise-name">${esc(ex.name)} terminé !</h2>
        <span class="runner__chip">Charges : ${st.sets.map((s) => `${s.weightKg || '—'}×${s.reps}`).join(' · ')}</span>
      </div>`;
    } else {
      // Phase « récap » : progression vs séances précédentes + PR all-time.
      body = `<div class="runner__stage runner__stage--recap">
        <p class="runner__progress">SÉANCE TERMINÉE · ${nEx} exercices</p>
        <h2 class="runner__exercise-name">${esc(st.day.label)}</h2>
        ${recapHint()}
        ${buildRecapRows()}
      </div>`;
    }

    const controls = st.phase === 'ready'
      ? `<button type="button" class="runner__btn runner__btn--solid" id="runner-main">▶ Démarrer la série</button>`
      : st.phase === 'rest'
      ? ''
      : st.phase === 'recap'
      ? `<button type="button" class="runner__btn runner__btn--solid" id="runner-main">✓ C'est dans le journal</button>`
      : `<button type="button" class="runner__btn runner__btn--solid" id="runner-main">${st.exIdx === nEx - 1 ? '✓ Terminer la séance' : '→ Exo suivant'}</button>`;

    root.innerHTML = `<div class="runner__panel">
      <div class="runner__header">
        <p class="runner__day-title">${esc(st.day.label)}</p>
        <button type="button" id="runner-close" aria-label="Fermer le runner">✕</button>
      </div>
      ${body}
      <div class="runner__footer"><div class="runner__buttons">${controls}</div></div>
    </div>`;

    query<HTMLElement>('runner-close', root)?.addEventListener('click', requestClose);

    if (st.phase === 'ready') {
      const go = (): void => {
        const wInput = query<HTMLInputElement>('runner-weight', root);
        const rInput = query<HTMLInputElement>('runner-reps', root);
        if (!state) return;
        st.sets.push({ weightKg: Number(wInput?.value) || 0, reps: Number(rInput?.value) || 0, effort: st.effort });
        startRest();
      };
      query<HTMLElement>('runner-main', root)?.addEventListener('click', go);
      // Charge figée : un tap sur la suggestion monte la charge de +2.5 kg pour lancer.
      root.querySelector('.runner__stall')?.addEventListener('click', (ev) => {
        const stall = ev.currentTarget as HTMLElement;
        query<HTMLInputElement>('runner-weight', root)?.setAttribute('value', String(Number(stall.getAttribute('data-stall-weight')) + 2.5));
        query<HTMLInputElement>('runner-reps', root)?.focus();
      });
      [query<HTMLInputElement>('runner-weight', root), query<HTMLInputElement>('runner-reps', root)].forEach((el) => {
        el?.addEventListener('keydown', (ev: KeyboardEvent) => { if (ev.key === 'Enter') query<HTMLElement>('runner-main', root)?.click(); });
      });
      // Chips de ressenti : sélection unique par série, persistée dans la série du jour.
      root.querySelectorAll('.effort-chip').forEach((chip) => chip.addEventListener('click', () => {
        if (!state) return;
        st.effort = (chip.getAttribute('data-effort') ?? 'normal') as SetEffort;
        root.querySelectorAll('.effort-chip').forEach((c) => {
          const selected = c === chip;
          c.classList.toggle('is-selected', selected);
          c.setAttribute('aria-pressed', String(selected));
        });
      }));
    } else if (st.phase === 'rest') {
      query<HTMLElement>('runner-rest-dec', root)?.addEventListener('click', () => adjustRest(-10_000));
      query<HTMLElement>('runner-rest-inc', root)?.addEventListener('click', () => adjustRest(10_000));
      root.querySelectorAll('.rest-preset').forEach((chip) => {
        chip.addEventListener('click', () => setRestPreset(Number(chip.getAttribute('data-rest') ?? 0)));
      });
      query<HTMLElement>('runner-pause', root)?.addEventListener('click', togglePause);
    } else if (st.phase === 'done') {
      query<HTMLElement>('runner-main', root)?.addEventListener('click', finishExercise);
    } else if (st.phase === 'recap') {
      query<HTMLElement>('runner-main', root)?.addEventListener('click', closeRunner);
    }
  }

  // ---- Pauses : réglables ±10 s en plein décompte, limites 10 s – 5 min.

  function adjustRest(deltaMs: number): void {
    if (!state || state.phase !== 'rest') return;
    const left = Math.min(300_000, Math.max(5_000, state.restLeft + deltaMs));
    state.restTotal = Math.min(300_000, Math.max(state.restLeft, left)); // l'anneau part de la totale courante
    state.restLeft = left;
    renderRestUI();
    root.querySelectorAll('.rest-preset').forEach((c) => c.classList.remove('is-active')); // réglage manuel > préréglages
  }

  /** Préréglage : repart de zéro sur la durée choisie ; l'anneau reste exact. */
  function setRestPreset(ms: number): void {
    if (!state || state.phase !== 'rest') return;
    const clamped = Math.min(300_000, Math.max(5_000, ms));
    state.restMs = clamped; // la prochaine pause repartira de ce choix
    state.restTotal = clamped;
    state.restLeft = clamped;
    render();
  }

  function togglePause(): void {
    if (!state || state.phase !== 'rest') return;
    state.paused = !state.paused;
    const btn = query<HTMLElement>('runner-pause', root);
    if (btn) btn.textContent = state.paused ? '▶ Reprendre' : '⏸ Pause / Reprendre';
    if (!state.paused && ringRaf === null) ringRaf = requestAnimationFrame(tickRing);
  }

  function renderRestUI(): void {
    if (!state) return;
    const fill = query<HTMLElement>('runner-ring-fill', root);
    const timer = query<HTMLElement>('runner-timer', root);
    const out = query<HTMLElement>('runner-rest-out', root);
    const left = Math.max(0, state.restLeft);
    if (fill) fill.style.strokeDashoffset = String((RING_C * (left / Math.max(state.restTotal, 1))).toFixed(2));
    if (timer && left > 0) {
      const s = Math.ceil(left / 1000);
      timer.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }
    if (out) out.textContent = `${Math.round(left / 1000)} s`;
  }

  function startRest(): void {
    if (!state) return;
    state.phase = 'rest';
    state.restTotal = state.restMs;
    state.restLeft = state.restMs;
    state.lastTick = performance.now();
    render();
    ringRaf = requestAnimationFrame(tickRing);
  }

  /** Décompte piloté par le temps écoulé entre deux frames : pause et réglages restent exacts. */
  function tickRing(): void {
    if (!state || state.phase !== 'rest') { ringRaf = null; return; }
    const now = performance.now();
    if (!state.paused) state.restLeft = Math.max(0, state.restLeft - (now - state.lastTick));
    state.lastTick = now;
    renderRestUI();
    if (state.restLeft === 0) { endRest(); return; }
    ringRaf = requestAnimationFrame(tickRing);
  }

  function endRest(): void {
    if (!state || state.phase !== 'rest') return;
    stopRest();
    const ex = state.day.exercises[state.exIdx];
    if (!ex) return;
    // Sauvegarde l'exo au fil de l'eau : rien ne se perd si on ferme en pleine séance.
    saveSets(ex.key, state.sets.slice());
    refreshLastCharges();
    state.setIdx += 1;
    // Objectif de séries atteint : plus de saisie, place au bouton d'enchaînement.
    if (state.setIdx >= SETS_PER_EXO) state.phase = 'done';
    else state.phase = 'ready';
    render();
  }

  function stopRest(): void {
    if (ringRaf !== null) { cancelAnimationFrame(ringRaf); ringRaf = null; }
  }

  function finishExercise(): void {
    if (!state) return;
    const ex = state.day.exercises[state.exIdx];
    if (!ex) return;
    saveSets(ex.key, state.sets.slice());
    refreshLastCharges();
    // Mémorise cet exo pour le récapitulatif affiché en fin de séance.
    state.log.push({ key: ex.key, name: ex.name, sets: state.sets.slice() });
    if (state.exIdx === state.day.exercises.length - 1) { state.phase = 'recap'; render(); return; }
    state.exIdx += 1; state.setIdx = 0; state.sets = []; state.effort = 'normal'; state.phase = 'ready'; render();
  }

  // ---- Récapitulatif de fin de séance : charge du jour vs meilleur historique (hors jour même).

  /** Hint de séance : aucune série « dure » ce jour-là → on peut viser plus lourd la prochaine fois. */
  function recapHint(): string {
    if (!state) return '';
    const efforts: SetEffort[] = state.log.flatMap((it) => it.sets.map((s) => s.effort)).filter((e): e is SetEffort => Boolean(e));
    if (!efforts.length) return '';
    if (isHardDay(efforts)) return ''; // journée exigeante : on laisse la marge
    return '<p class="recap__hint">Ressenti léger ce jour-là — vise une charge supérieure la prochaine séance.</p>';
  }

  function buildRecapRows(): string {
    if (!state) return '';
    const today = sessionDate();
    return state.log.map((item, i) => {
      const best = maxWeight(item.sets);
      const prev = previousBestWeight(item.key, today);
      const hasHistory = Object.keys(sessions()[item.key] ?? {}).some((d) => d !== today);
      let badge = '';
      let delta = '';
      if (!hasHistory && best > 0) {
        // Première séance enregistrée pour cet exo : pas de PR, juste le début.
        badge = '<span class="recap__pr recap__pr--first">1ʳᵉ séance</span>';
      } else if (prev > 0 && best > prev) {
        badge = '<span class="recap__pr" title="Nouveau record personnel">ALL-TIME PR</span>';
        delta = `<p class="recap__delta">+${best - prev} kg vs ${prev} kg</p>`;
      }
      const stats = best > 0
        ? `<p class="recap__stats">${best} kg × ${item.sets.map((s) => s.reps || '—').join(' / ')}</p>`
        : '<p class="recap__stats recap__stats--empty">aucune charge enregistrée</p>';
      return `<div class="recap-row${badge ? ' recap-row--pr' : ''}">
        <span class="recap-row__num">${String(i + 1).padStart(2, '0')}</span>
        <div class="recap-row__body">
          <div class="recap-row__head"><p class="recap-row__name">${esc(item.name)}</p>${badge}</div>
          ${stats}${delta ? `<p class="recap__delta">${delta.replace(/^<p class="recap__delta">|<\/p>$/g, '')}</p>` : ''}
        </div>
      </div>`;
    }).join('');
  }

  // ---- Câblage : un bouton « Lancer la séance » par carte de journée.

  document.querySelectorAll('.programme__start[data-day]').forEach((btn) => {
    btn.addEventListener('click', () => openDay(btn.getAttribute('data-day') ?? ''));
  });

  // Journal : construit à l'init, puis suivi du changement de date.
  refreshJournal();
  if (dateInput) dateInput.addEventListener('change', refreshJournal);

  // Échap ferme le runner ou les stats ; Espace = action principale (runner ouvert).
  window.addEventListener('keydown', (ev: KeyboardEvent) => {
    const overlay = query<HTMLElement>('journal-overlay');
    if (!root.hidden) {
      if (ev.key === 'Escape') {
        const confirmEl = query<HTMLElement>('runner-confirm');
        if (confirmEl && !confirmEl.hidden) hideConfirm(); else requestClose();
        return;
      }
      if (ev.code === 'Space') {
        ev.preventDefault();
        const main = query<HTMLElement>('runner-main', root);
        if (main) main.click();
        else togglePause();
      }
      return;
    }
    if (overlay && !overlay.hidden && ev.key === 'Escape') closeJournal();
  });
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initProgramme();
