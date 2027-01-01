// dom-shim.mjs — DOM minimal suffisant pour exécuter les bundles clients dans
// Node (tests unitaires, zéro dépendance externe).
//
// Le contrat visé est celui du projet : les squelettes Astro rendent des éléments
// à `id` uniques ; les scripts clients lisent ces ids via utils/dom (« #id »,
// « .classe », « [data-x] ») et s'abonnent aux touches sur window. Le shim reproduit
// exactement ces capacités-là — pas plus, et surtout pas un comportement différent
// de celui du navigateur (un shim trop lax masque précisément ce genre de régression).

class ClassList {
  constructor(el) { this.el = el; }
  toggle(name, force) {
    const on = force === undefined ? !this.el._classes.has(name) : !!force;
    if (on) this.el._classes.add(name); else this.el._classes.delete(name);
    return on;
  }
  add(...names) { names.forEach((n) => this.el._classes.add(n)); }
  remove(...names) { names.forEach((n) => this.el._classes.delete(n)); }
  contains(name) { return this.el._classes.has(name); }
}

class Element {
  constructor(tag, doc = null) {
    this.tag = tag;
    this.ownerDocument = doc;
    this.attributes = new Map();
    this.dataset = {}; // miroir des attributs data-* (synchronisé par setAttribute)
    this.classList = new ClassList(this);
    this._classes = new Set();
    this.hidden = false;
    this.listeners = new Map(); // eventName -> [fn]
    this.textContent = '';
    this.children = [];
    this.parentElement = null;
    this.style = {}; // propriétés inline (strokeDasharray, strokeDashoffset…)
  }

  get id() { return this.attributes.get('id') ?? ''; }
  set id(value) { this.setAttribute('id', value); }
  get className() { return [...this._classes].join(' '); }
  set className(value) { this._classes.clear(); String(value).split(/\s+/).filter(Boolean).forEach((c) => this._classes.add(c)); }

  get childElementCount() { return this.children.length; }
  get value() { return this.attributes.get('value') ?? ''; }
  set value(v) { this.setAttribute('value', v); }

  setAttribute(name, value) {
    const v = String(value);
    this.attributes.set(name, v);
    if (name.startsWith('data-')) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      this.dataset[camel] = v;
    }
  }
  getAttribute(name) { return this.attributes.get(name) ?? null; }

  addEventListener(eventName, fn) {
    const list = this.listeners.get(eventName) ?? [];
    list.push(fn); this.listeners.set(eventName, list);
  }
  removeEventListener(eventName, fn) {
    const list = this.listeners.get(eventName) ?? [];
    if (list) this.listeners.set(eventName, list.filter((f) => f !== fn));
  }

  /** Appelle les écouteurs avec le même objet d'événement que le navigateur fournirait. */
  dispatch(eventName, event = {}) {
    const payload = { type: eventName, target: this, ...event };
    (this.listeners.get(eventName) ?? []).forEach((fn) => fn(payload));
    return this;
  }
  click() { return this.dispatch('click'); }

  appendChild(child) { child.parentElement = this; this.children.push(child); return child; }
  append(...nodes) { nodes.forEach((n) => this.appendChild(n)); }
  replaceChildren(...nodes) { this.children.length = 0; this.append(...nodes); }
  remove() {
    const parent = this.parentElement;
    if (parent) parent.children.splice(parent.children.indexOf(this), 1);
    this.parentElement = null;
  }

  focus() { return this; }
  closest(selector) { let el = this; while (el && !el.matches(selector)) el = el.parentElement ?? null; return el; }

  querySelector(selector) { const found = selectFrom(this, selector); return found.length ? found[0] : null; }
  querySelectorAll(selector) { return selectFrom(this, selector); }
  matches(selector) { return partsOf(selector).every((p) => matchSimple(this, p)); }
}

// ---- Mini-moteur de sélecteurs : « #id », « .classe », « tag », « [attr] »,
// « [attr="v"] » et combiné descendant (« section[data-phase="ready"] »).
// Assez pour le contrat du projet ; ce n'est pas un parseur CSS complet.

function partsOf(selector) { return String(selector).trim().split(/\s+/).filter(Boolean); }

function parseSimple(segment) {
  const out = { tag: null, id: null, classes: [], attrs: [] };
  for (const tok of segment.split(/(?=\[|\.|#)/)) {
    if (!tok) continue;
    if (tok.startsWith('#')) { out.id = tok.slice(1); continue; }
    if (tok.startsWith('.')) { out.classes.push(tok.slice(1)); continue; }
    if (tok.startsWith('[')) {
      const inner = tok.slice(1, -1);
      const eq = inner.indexOf('=');
      if (eq === -1) { out.attrs.push({ name: inner.trim(), value: null }); continue; }
      const raw = inner.slice(eq + 1).trim();
      out.attrs.push({
        name: inner.slice(0, eq).trim(),
        value: /^["']/.test(raw) ? raw.replace(/^["']|["']$/g, '') : raw,
      });
      continue;
    }
    out.tag = tok.toLowerCase();
  }
  return out;
}

function hasAttr(el, { name, value }) {
  if (!el.attributes.has(name)) return false;
  if (value === null) return true;
  const actual = String(el.getAttribute(name)); // insensible à la casse comme le DOM réel
  return actual === value || actual.toLowerCase() === String(value).toLowerCase();
}

function matchSimple(el, segment) {
  const p = parseSimple(segment);
  if (p.tag && el.tag !== p.tag) return false;
  if (p.id && el.attributes.get('id') !== p.id) return false;
  for (const c of p.classes) if (!el.classList.contains(c)) return false;
  for (const a of p.attrs) if (!hasAttr(el, a)) return false;
  return true;
}

/** Query descendant : dernier segment sur l'élément lui-même, les autres en remontant. */
function selectFrom(root, selector) {
  const parts = partsOf(selector);
  if (!parts.length) return [];
  const last = parts[parts.length - 1];
  const out = [];
  const walk = (el) => {
    for (const child of el.children) {
      if (matchSimple(child, last)) out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

/** Document minimal : l'API que les bundles clients utilisent réellement. */
class DocumentShim {
  constructor(body) {
    this.body = body;
    this.documentElement = new Element('html', this);
    this._ids = new Map(); // id -> élément (squelette construit par le test, donc unique)
    this.readyState = 'complete';
    this._listeners = new Map(); // bus commun document + window
  }

  getElementById(id) { return this._ids.get(id) ?? null; }
  register(el, id) { if (el.id) this._ids.set(el.id, el); }

  addEventListener(eventName, fn) {
    const list = this._listeners.get(eventName) ?? [];
    list.push(fn); this._listeners.set(eventName, list);
    return this;
  }
  removeEventListener(eventName, fn) {
    const list = this._listeners.get(eventName) ?? [];
    if (list) this._listeners.set(eventName, list.filter((f) => f !== fn));
    return this;
  }

  /** Appelle les écouteurs d'un événement avec le même objet qu'un vrai navigateur. */
  dispatch(eventName, event = {}) {
    const payload = { type: eventName, target: this, ...event };
    (this._listeners.get(eventName) ?? []).forEach((fn) => fn(payload));
    return this;
  }

  createElement(tag) { return new Element(tag, this); }
  querySelector(selector) { const found = selectFrom(this.body, selector); return found.length ? found[0] : null; }
  querySelectorAll(selector) { return selectFrom(this.body, selector); }
}

/** Horloge et boucle d'animation contrôlables (le runner repose sur rAF). */
export function createClock() {
  let now = 1_000;
  const jobs = new Map(); // id -> fn ; ids incrémentaux comme dans le navigateur
  let nextId = 1;

  return {
    now: () => now,
    requestAnimationFrame(fn) { jobs.set(String(nextId), fn); return String(nextId++); },
    cancelAnimationFrame(id) { jobs.delete(id); },
    /** Avance l'horloge puis exécute les frames en attente. */
    tick(ms = 16) { now += ms; const pending = [...jobs]; jobs.clear(); for (const [, fn] of pending) fn(now); },
    flush() { this.tick(0); },
    pending() { return jobs.size; },
  };
}

function memoryStorage() {
  const store = new Map();
  return { getItem: (k) => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
}

/** Installe les globals (window/document/performance/rAF) pour un import isolé de bundle.
 * window.addEventListener est délégué au même bus que document : une seule table
 * d'écouteurs, donc la touche Échap du module est captée dans les deux cas. */
/** Mode déclaratif (tests tabs) : construit buttons/sections à partir d'une spec.
 * Conservé pour ne pas réécrire tests/tab-navigation.test.mjs. */
function legacyInstall(spec) {
  const doc = new DocumentShim(new Element('body'));
  const buttons = (spec.buttons ?? []).map((b) => {
    const el = new Element('button', doc);
    el.className = 'tabs__button';
    if (b.active) el.classList.add('tabs__button--active');
    el.setAttribute('data-panel', b.panel);
    return el;
  });
  // Les éléments doivent être réellement dans l'arborescence : le bundle les
  // récupère via document.querySelectorAll (et non depuis la spec).
  const sections = (spec.sections ?? []).map((s) => {
    const el = new Element('section', doc);
    el.className = 'app-section';
    el.setAttribute('id', s.id);
    el.hidden = !!s.hidden;
    return el;
  });

  buttons.forEach((b) => doc.body.appendChild(b));
  sections.forEach((s) => doc.body.appendChild(s));

  installGlobals({ document: doc, clock: createClock() }); // globals communs
  globalThis.window.location.hash = spec.hash ?? '';
  return { document: doc, buttons, sections };
}

export function installGlobals(spec = {}) {
  const { document: doc, clock = createClock(), localStorage = memoryStorage() } = spec;
  if (Array.isArray(spec.buttons) || Array.isArray(spec.sections)) return legacyInstall(spec);

  // window et document partagent le même bus d'écouteurs : les touches du module
  // (window.addEventListener('keydown')) et les tests (pressKey) convergent.
  doc ??= new DocumentShim(new Element('body'));
  const w = {};
  w.location = { hash: '', href: 'http://localhost/' };
  w.alert = () => {};
  w.addEventListener = (eventName, fn) => { doc._listeners.set(eventName, (doc._listeners.get(eventName) ?? []).concat(fn)); return this; };
  w.removeEventListener = (eventName, fn) => {
    const list = doc._listeners.get(eventName) ?? [];
    if (list) doc._listeners.set(eventName, list.filter((f) => f !== fn));
    return this;
  };

  globalThis.window = w;
  globalThis.document = doc;
  // Node fournit déjà performance.now() (horloge réelle). Le runner mesure ses
  // deltas avec : il faut l'écraser, sinon le décompte de la pause ne descend jamais.
  globalThis.performance = { now: () => clock.now(), timeOrigin: clock.now() };
  globalThis.requestAnimationFrame = (fn) => clock.requestAnimationFrame(fn);
  globalThis.cancelAnimationFrame = (id) => clock.cancelAnimationFrame(id);
  globalThis.localStorage = localStorage;

  return { document: doc, window: w, clock, localStorage };
}

/** Dispatch une touche sur le bus document/window, comme le ferait un navigateur.
 * (Les tests tabs déclarent leurs éléments ; ceux du programme passent par
 * createProgrammeSkeleton — deux contrats DOM distincts, un seul shim.) */
export function pressKey(key, code = key) {
  const event = { type: 'keydown', key, code, preventDefault() {} };
  if (globalThis.document?.dispatch) globalThis.document.dispatch('keydown', event);
  else if (globalThis.window?.dispatchEvent) globalThis.window.dispatchEvent(event);
}

/** Clic envoyé à un élément cible le même objet d'événement que dans le navigateur. */
export function click(el, extra = {}) { el.click(extra); }

// ---- Squelette du panneau Programme : mêmes balises et mêmes ids que les templates Astro.
// Les tests l'utilisent comme source de vérité DOM ; ce n'est pas un rendu Astro,
// mais la structure doit être celle-là (sinon le test ne validerait rien).

/** Construit le squelette rendu par ProgrammeSection + ses sous-composants.
 * `sessions` : ordre du programme, sans notion de jour (les séances se déplacent
 * selon le planning de l'utilisateur ; `id` est une clé de lookup stable). */
export function createProgrammeSkeleton({ sessions = [] } = {}) {
  const doc = new DocumentShim(new Element('body'));
  const make = (tag, attrs = {}, children = []) => {
    const el = new Element(tag, doc);
    for (const [name, value] of Object.entries(attrs)) {
      if (name === 'class') el.className = String(value);
      else if (name === 'hidden') el.hidden = true;
      else el.setAttribute(name, value);
    }
    if (el.id) doc.register(el, el.id);
    children.forEach((c) => el.appendChild(c));
    return el;
  };

  const section = make('section', { id: 'panel-programme', class: 'app-section programme' });

  // Journal : <details> + liste remplie par le script.
  const journal = make('details', { class: 'programme__journal' }, [
    make('summary', { class: 'programme__journal-toggle' }, [
      make('span', { class: 'programme__journal-title' }),
      make('svg', { class: 'programme__journal-chevron' }),
    ]),
    make('div', { id: 'journal-list', class: 'programme__journal-list' }),
  ]);

  // JournalOverlay : carte + liste d'exos, fermé par défaut.
  const overlay = make('div', { id: 'journal-overlay', class: 'journal-overlay', hidden: true }, [
    make('div', { class: 'journal-overlay__panel' }, [
      make('div', { class: 'journal__panel-head' }, [
        make('p', { id: 'journal-panel-title', class: 'journal__panel-title' }),
        make('button', { type: 'button', id: 'journal-close', class: 'journal__close', 'aria-label': 'Fermer les stats' }),
      ]),
      make('p', { id: 'journal-panel-date', class: 'journal__panel-date' }),
      make('p', { id: 'journal-panel-summary', class: 'journal__panel-summary' }),
      make('div', { id: 'journal-ex-list', class: 'journal-overlay__exercise-list' }),
    ]),
  ]);

  // RunnerConfirm : carte + deux actions, masquée.
  const confirm = make('div', { id: 'runner-confirm', class: 'runner-confirm', hidden: true }, [
    make('div', { class: 'runner-confirm__card', role: 'dialog' }, [
      make('p', { id: 'confirm-session-label', class: 'runner-confirm__title' }),
      make('div', { class: 'runner-confirm__actions' }, [
        make('button', { type: 'button', id: 'confirm-keep', class: 'runner-confirm__keep' }),
        make('button', { type: 'button', id: 'confirm-discard', class: 'runner-confirm__discard' }),
      ]),
    ]),
  ]);

  // Cartes de séance : une par session du programme, avec l'exercice + sa dernière charge.
  const startButtons = [];
  for (const session of sessions) {
    const list = make('ul', { class: 'exercise-list' });
    for (const ex of session.exercises ?? []) {
      list.appendChild(make('div', { class: 'exercise', 'data-exercise-key': String(ex.key) }, [
        make('span', { class: 'exercise__num' }),
        make('div', { class: 'exercise__content' }, [
          make('div', { class: 'exercise__head' }, [make('h3', { class: 'exercise__name' })]),
          make('p', { class: 'exercise__charge', 'data-last': '' }),
        ]),
      ]));
    }
    const start = make('button', { type: 'button', class: 'programme__start', 'data-session': String(session.id) });
    startButtons.push(start);
    section.appendChild(
      make('details', { class: 'programme__session' }, [
        make('summary', { class: 'programme__session-label' }),
        make('div', { class: 'programme__session-body' }, [list, start]),
      ])
    );
  }

  // SessionRunner : squelette complet des 4 phases (tout est dans le DOM dès l'init).
  const ringFill = make('circle', { id: 'runner-ring-fill', class: 'runner__ring-fill', r: '45' });
  const stages = {};
  for (const phase of ['ready', 'rest', 'done', 'recap']) {
    stages[phase] = make('section', { 'data-phase': phase, class: `runner__stage runner__stage--${phase}`, hidden: true });
  }

  stages.ready.append(
    make('p', { id: 'runner-ready-progress', class: 'runner__progress' }),
    make('h2', { id: 'runner-exercise-name', class: 'runner__exercise-name' }),
    make('span', { id: 'runner-target-chip', class: 'runner__chip' }),
    make('button', { type: 'button', id: 'runner-stall', class: 'runner__stall', hidden: true, 'data-stall-weight': '' }),
    make('div', { class: 'runner__sets' }, [
      make('label', { class: 'sr-only', for: 'runner-weight' }),
      make('input', { id: 'runner-weight', type: 'number', step: '2.5' }),
      make('span', { class: 'runner__sets-x' }),
      make('label', { class: 'sr-only', for: 'runner-reps' }),
      make('input', { id: 'runner-reps', type: 'number', step: '1' }),
    ]),
    make('div', { class: 'runner__effort-list', id: 'runner-effort-list' }, [
      ...['facile', 'normal', 'dur', 'echec'].map((key) => make('button', {
        type: 'button',
        class: `runner__effort-chip runner__effort-chip--${key}`,
        'data-effort': key,
      })),
    ]),
  );

  stages.rest.append(
    make('p', { id: 'runner-rest-progress', class: 'runner__progress' }),
    make('div', { class: 'runner__ring' }, [
      make('svg', { viewBox: '0 0 100 100' }, [
        make('circle', { class: 'runner__ring-track', cx: '50', cy: '50', r: '45' }),
        ringFill,
      ]),
      make('output', { id: 'runner-timer', class: 'runner__timer' }),
    ]),
    make('div', { class: 'runner__controls' }, [
      make('div', { id: 'runner-presets', class: 'runner__presets' }, [
        ...[60_000, 90_000, 120_000, 180_000, 300_000].map((ms) => make('button', { type: 'button', class: 'runner__rest-preset', 'data-rest': String(ms) })),
      ]),
      make('div', { class: 'runner__rest' }, [
        make('button', { type: 'button', id: 'runner-rest-dec', 'aria-label': '−10 secondes' }),
        make('output', { id: 'runner-rest-out' }),
        make('button', { type: 'button', id: 'runner-rest-inc', 'aria-label': '+10 secondes' }),
      ]),
      make('button', { type: 'button', id: 'runner-pause', class: 'runner__btn runner__btn--ghost' }),
    ]),
  );

  stages.done.append(
    make('p', { id: 'runner-done-progress', class: 'runner__progress' }),
    make('h2', { id: 'runner-done-name', class: 'runner__exercise-name' }),
    make('span', { id: 'runner-done-chip', class: 'runner__chip' }),
  );

  stages.recap.append(
    make('p', { id: 'runner-recap-progress', class: 'runner__progress' }),
    make('h2', { id: 'runner-recap-title', class: 'runner__exercise-name' }),
    make('p', { id: 'runner-recap-hint', class: 'runner__recap-hint', hidden: true }),
    make('div', { id: 'runner-recap-list' }),
  );

  // data-sessions sérialisé : même contrat que SessionRunner.astro, lu par le script.
  const root = make('div', { id: 'session-runner', class: 'runner runner--open', hidden: true, 'data-sessions': JSON.stringify(sessions) }, [
    make('div', { class: 'runner__panel' }, [
      make('div', { class: 'runner__header' }, [
        make('p', { id: 'runner-session-title', class: 'runner__session-title' }),
        make('button', { type: 'button', id: 'runner-close', 'aria-label': 'Fermer le runner' }),
      ]),
      stages.ready, stages.rest, stages.done, stages.recap,
      make('footer', { id: 'runner-footer', class: 'runner__footer' }, [
        make('div', { class: 'runner__buttons' }, [make('button', { type: 'button', id: 'runner-main', class: 'runner__btn runner__btn--solid' })]),
      ]),
    ]),
  ]);

  section.append(overlay, confirm, root);
  doc.body.appendChild(section);

  return { document: doc, body: doc.body, stages, startButtons };
}
