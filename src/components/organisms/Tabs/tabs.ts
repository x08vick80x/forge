// Runtime des onglets : activation du panneau + synchronisation de l'URL
// (#/nutrition pour partager/restaurer un onglet).

import type { PanelKey } from '@/types/ui';

const PANEL_KEYS: readonly PanelKey[] = ['programme', 'nutrition', 'metrics'];

function isPanelKey(value: string | undefined): value is PanelKey {
  return value !== undefined && (PANEL_KEYS as readonly string[]).includes(value);
}

/** Affiche le panneau demandé : met à jour les boutons et cache les sections. */
function activate(key: PanelKey, buttons: NodeListOf<HTMLButtonElement>): void {
  for (const button of buttons) {
    const active = button.dataset.panel === key;
    button.classList.toggle('tabs__button--active', active);
    button.setAttribute('aria-selected', String(active));
  }
  document.querySelectorAll<HTMLElement>('.app-section').forEach((section) => {
    section.hidden = section.id !== `panel-${key}`;
  });
}

export function initTabs(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('.tabs__button');
  if (buttons.length === 0) return;

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const key = button.dataset.panel;
      activate(isPanelKey(key) ? key : 'programme', buttons);
    });
  }

  // Support du hash (#/nutrition…) pour partager/restaurer un onglet.
  const runHash = (): void => {
    const hash = window.location.hash;
    const panel = hash.slice(2);
    if (isPanelKey(panel)) {
      activate(panel, buttons);
    }
  };

  // Un module de type script est exécuté après le parsing du DOM ; on se
  // garde une option au cas où il serait évalué pendant le chargement.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runHash, { once: true });
  } else {
    runHash();
  }
}

// Auto-initalisation : ce module est chargé par le navigateur via
// /client/tabs.js ; les scripts « module » sont différés jusqu'au parsing du
// DOM complet, on peut donc attacher la logique directement.
initTabs();
