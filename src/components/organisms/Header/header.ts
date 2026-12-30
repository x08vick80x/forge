// Runtime du header : bascule de thème (préchargée par le layout, ici on
// gère l'état), export/import JSON de la base locale.

import type { ThemeMode } from '@/types/ui';
import { currentTheme } from '@/utils/canvas';
import { downloadBackup, getDb, parseBackup } from '@/utils/storage';

const THEME_KEY = 'fitnessTheme';
const META_COLOR: Record<ThemeMode, string> = {
  dark: '#070a12',
  light: '#f6f8fb',
};

/** Met à jour l'icône, l'état ARIA et la couleur du meta du header. */
function syncThemeUI(mode: ThemeMode): void {
  const button = document.querySelector<HTMLButtonElement>('.header__theme-toggle');
  if (button) {
    button.textContent = mode === 'light' ? '☾' : '☀';
    button.setAttribute('aria-pressed', String(mode === 'light'));
  }
  const meta = document.querySelector<HTMLMetaElement>('#meta-theme-color');
  if (meta) meta.content = META_COLOR[mode];
}

function toggleTheme(): void {
  const next: ThemeMode = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* stockage indisponible */ }
  syncThemeUI(next);
}

export function initHeader(): void {
  // Le bootstrap de layout a déjà posé data-theme : on aligne l'UI dessus.
  syncThemeUI(currentTheme());

  document.querySelector('.header__theme-toggle')?.addEventListener('click', toggleTheme);

  const exportButton = document.getElementById('btn-export');
  if (exportButton) {
    exportButton.addEventListener('click', () => downloadBackup(getDb()));
  }

  const fileInput = document.getElementById('file-import');
  if (!(fileInput instanceof HTMLInputElement)) return;

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.item(0);
    if (!file) return;

    // Relecture complète : une base importée remplace la locale.
    void file.text().then((raw: string) => {
      const imported = parseBackup(raw);
      if (imported === null) {
        throw new Error('Fichier invalide');
      }
      document.documentElement.style.pointerEvents = 'none'; // évite double soumission
      localStorage.setItem('pwaFitnessTracker.v1', JSON.stringify(imported));
      window.location.reload();
    }).catch(() => {
      window.alert('Fichier invalide : JSON attendu avec une clé « sessions ».');
    });
  });
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initHeader();
