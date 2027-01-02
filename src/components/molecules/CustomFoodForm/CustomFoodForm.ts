// Runtime du molecule « entrée personnalisée » : à la soumission l'aliment est
// ajouté à db.nutrition du jour, le formulaire est réinitialisé puis l'événement
// forge:nutrition-data-changed est émis. NutritionLog et NutritionChart relisent
// alors le storage.

import type { NutritionItem } from '@/types/db';
import { NUTRITION_DATA_CHANGED_EVENT } from '@/utils/events';
import { todayIso } from '@/utils/dates';
import { getDb, saveDb } from '@/utils/storage';
import { needId } from '@/utils/dom';

export function initCustomFoodForm(): void {
  const form = document.querySelector<HTMLFormElement>('.custom-food-form');
  if (!form) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const nameInput = needId<HTMLInputElement>('custom-name');
    const kcalInput = needId<HTMLInputElement>('custom-kcal');
    const proteinInput = needId<HTMLInputElement>('custom-protein');

    const item: NutritionItem = {
      id: Date.now(),
      name: nameInput.value.trim() || 'Aliment',
      calories: Math.max(0, Number(kcalInput.value) || 0),
      protein: Math.max(0, Number(proteinInput.value) || 0),
    };

    const db = getDb();
    db.nutrition[todayIso()] = [...(db.nutrition[todayIso()] ?? []), item];
    saveDb(db);

    form.reset();
    document.dispatchEvent(new CustomEvent(NUTRITION_DATA_CHANGED_EVENT));
  });
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initCustomFoodForm();