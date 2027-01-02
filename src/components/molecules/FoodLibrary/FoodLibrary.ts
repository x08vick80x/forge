// Runtime du molecule « bibliothèque d'aliments rapides » : un clic sur un
// bouton ajoute l'aliment à db.nutrition du jour puis émet
// forge:nutrition-data-changed. La molecule n'affiche ni totaux ni journal :
// NutritionLog écoute le même événement et re-render.

import type { NutritionItem } from '@/types/db';
import { NUTRITION_DATA_CHANGED_EVENT } from '@/utils/events';
import { todayIso } from '@/utils/dates';
import { getDb, saveDb } from '@/utils/storage';

function bindClicks(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('.food-library__food-btn');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const name = button.querySelector<HTMLElement>('.food-library__food-name')?.textContent ?? 'Aliment';
      const kcal = Number(button.dataset.kcal ?? 0);
      const protein = Number(button.dataset.protein ?? 0);

      const item: NutritionItem = {
        id: Date.now(),
        name,
        calories: Math.max(0, kcal),
        protein: Math.max(0, protein),
      };

      const db = getDb();
      db.nutrition[todayIso()] = [...(db.nutrition[todayIso()] ?? []), item];
      saveDb(db);

      document.dispatchEvent(new CustomEvent(NUTRITION_DATA_CHANGED_EVENT));
    });
  }
}

export function initFoodLibrary(): void {
  bindClicks();
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initFoodLibrary();