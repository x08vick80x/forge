// Runtime du sélecteur de deload : rendu du compte à rebours, de la barre de
// progression du cycle 56 jours et persistance de la date choisie.

import { addDays } from '@/utils/dates';
import { getDb, saveDb } from '@/utils/storage';
import { needId } from '@/utils/dom';

const CYCLE_DAYS = 56;
const DAY_MS = 86_400_000;

/** Rend le bloc deload : compte à rebours + barre de progression du cycle. */
function renderDeload(): void {
  const db = getDb();
  const input = needId<HTMLInputElement>('deload-date');
  const infoEl = needId<HTMLElement>('deload-info');
  const countdownEl = needId<HTMLElement>('deload-countdown');
  const fillEl = needId<HTMLElement>('deload-cycle-fill');

  if (db.settings.deloadDate) {
    input.value = db.settings.deloadDate;
  }

  if (!db.settings.deloadDate) {
    infoEl.textContent = 'Aucun deload enregistré — ajoute une date pour suivre le cycle de 56 jours.';
    countdownEl.textContent = '';
    fillEl.style.width = '0%';
    return;
  }

  const startMs = Date.parse(db.settings.deloadDate);
  if (Number.isNaN(startMs)) return;

  const todayMs = Date.now();
  const elapsedDays = Math.floor((todayMs - startMs) / DAY_MS);
  const remainingDays = CYCLE_DAYS - elapsedDays;
  const pct = Math.min(100, Math.max(0, (elapsedDays / CYCLE_DAYS) * 100));

  fillEl.style.width = `${pct}%`;

  if (remainingDays > 0) {
    countdownEl.textContent = `J-${remainingDays}`;
    infoEl.textContent = `Cycle de ${CYCLE_DAYS} jours — deload dans ${remainingDays} jour(s). Prochain deload conseillé le ${addDays(db.settings.deloadDate, CYCLE_DAYS)}.`;
  } else if (remainingDays === 0) {
    countdownEl.textContent = 'J-0';
    infoEl.textContent = 'Deload aujourd’hui — cycle terminé, on enchaîne sur un deload propre.';
  } else {
    countdownEl.textContent = `+${Math.abs(remainingDays)} J`;
    infoEl.textContent = `Depuis le dernier deload : ${Math.abs(elapsedDays)} jours. Cycle dépassé — prévoir un deload.`;
  }
}

export function initDeload(): void {
  renderDeload();

  const input = needId<HTMLInputElement>('deload-date');
  input.addEventListener('change', () => {
    const db = getDb();
    db.settings.deloadDate = input.value || null;
    saveDb(db);
    renderDeload();
  });
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initDeload();