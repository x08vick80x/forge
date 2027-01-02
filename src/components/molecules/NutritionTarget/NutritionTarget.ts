// Runtime du molecule « cible protéique » : synchronise l'input sur la valeur
// persistée (db.settings.proteinTarget) et réémet forge:nutrition-data-changed
// après chaque écriture — les molecules voisines relisent alors le storage.

import { NUTRITION_DATA_CHANGED_EVENT } from '@/utils/events';
import { getDb, saveDb } from '@/utils/storage';
import { needId } from '@/utils/dom';

function sync(): void {
  const input = needId<HTMLInputElement>('protein-target');
  const db = getDb();
  db.settings.proteinTarget = Math.max(0, Number(input.value) || 0);
  saveDb(db);
  document.dispatchEvent(new CustomEvent(NUTRITION_DATA_CHANGED_EVENT));
}

export function initNutritionTarget(): void {
  const input = needId<HTMLInputElement>('protein-target');
  const db = getDb();
  // Le template affiche une valeur par défaut ; on aligne sur la base réelle.
  if (Number(input.value) !== db.settings.proteinTarget) {
    input.value = String(db.settings.proteinTarget);
  }

  input.addEventListener('change', sync);
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initNutritionTarget();