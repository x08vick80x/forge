// dom-shim.mjs — DOM minimal suffisant pour exécuter les bundles clients
// dans Node (tests unitaires, zéro dépendance externe).

class ClassList {
  constructor(el) { this.el = el; }
  toggle(name, force) {
    const on = force === undefined ? !this.el._classes.has(name) : !!force;
    if (on) this.el._classes.add(name); else this.el._classes.delete(name);
    return on;
  }
  add(name) { this.el._classes.add(name); }
  remove(name) { this.el._classes.delete(name); }
  contains(name) { return this.el._classes.has(name); }
}

class Element {
  constructor(tag) {
    this.tag = tag;
    this.attributes = new Map();
    this.dataset = {};
    this.classList = new ClassList(this);
    this._classes = new Set();
    this.hidden = false;
    this.listeners = new Map(); // eventName -> [fn]
    this.textContent = '';
  }

  get id() { return this.attributes.get('id') ?? ''; }
  set id(value) { this.setAttribute('id', value); }

  get className() { return [...this._classes].join(' '); }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    const camel = name.replace(/^data-/i, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (name.startsWith('data-')) this.dataset[camel] = String(value);
  }

  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(eventName, fn) {
    const list = this.listeners.get(eventName) ?? [];
    list.push(fn); this.listeners.set(eventName, list);
  }
  dispatch(eventName) {
    (this.listeners.get(eventName) ?? []).forEach((fn) => fn({ type: eventName }));
  }
  click() { return this.dispatch('click'); }

}

/** Construit un document shim à partir d'une description déclarative. */
export function createDocument(spec) {
  const buttons = (spec.buttons ?? []).map((b) => {
    const el = new Element('button');
    el.classList.add('tabs__button');
    if (b.active) el.classList.add('tabs__button--active');
    el.setAttribute('data-panel', b.panel);
    el.dataset.panel = b.panel;
    return el;
  });

  const sections = (spec.sections ?? []).map((s) => {
    const el = new Element('section');
    el.classList.add('app-section');
    el.setAttribute('id', s.id);
    el.hidden = !!s.hidden;
    return el;
  });

  const doc = {
    readyState: 'complete',
    documentElement: { style: { pointerEvents: '' } },
    _listeners: new Map(),
    addEventListener(eventName, fn) {
      const list = this._listeners.get(eventName) ?? [];
      list.push(fn); this._listeners.set(eventName, list);
    },
    querySelectorAll(selector) {
      if (selector === '.tabs__button') return buttons;
      if (selector === '.app-section') return sections;
      throw new Error(`Sélecteur non supporté dans le shim : « ${selector} »`);
    },
  };

  doc.buttons = buttons;
  doc.sections = sections;
  return { document: doc, buttons, sections };
}

/** Installe window/document globaux pour un import de bundle isolé. */
export function installGlobals(spec) {
  const env = createDocument(spec);
  globalThis.document = env.document;
  globalThis.window = Object.assign(globalThis.window ?? {}, {
    location: { hash: spec.hash ?? '', href: 'http://localhost/' },
    alert: () => {},
  });
  return env;
}