// Runtime du molecule « journal du jour » : rend la liste des aliments
// consignés aujourd'hui, les totaux protéines/kcal et la barre de progression.
// Producteurs émettent forge:nutrition-data-changed ; on re-render sur cet
// événement. La suppression d'un item est aussi gérée ici (re-render local +
// notification aux voisines).

import { NUTRITION_DATA_CHANGED_EVENT } from '@/utils/events';
import { todayIso } from '@/utils/dates';
import { getDb, saveDb } from '@/utils/storage';
import { needId } from '@/utils/dom';

function render(): void {
  const db = getDb();
  const iso = todayIso();
  const items = db.nutrition[iso] ?? [];
  const list = needId<HTMLUListElement>('nutrition-log-list');

  list.replaceChildren(...items.map((item, index) => {
    const li = document.createElement('li');
    li.className = 'nutrition-log__item';
    li.innerHTML = `
      <span class="nutrition-log__item-name">${item.name}</span>
      <span class="nutrition-log__item-macros">${item.calories} kcal · ${item.protein} g prot.</span>
      <button type="button" class="nutrition-log__item-remove" data-index="${index}" aria-label="Supprimer">
        ✕
      </button>
    `;
    return li;
  }));

  const removeButtons = list.querySelectorAll<HTMLButtonElement>('.nutrition-log__item-remove');
  for (const button of removeButtons) {
    const index = Number(button.dataset.index);
    if (!Number.isFinite(index)) continue;
    button.addEventListener('click', () => {
      db.nutrition[iso] = items.filter((_, i) => i !== index);
      saveDb(db);
      document.dispatchEvent(new CustomEvent(NUTRITION_DATA_CHANGED_EVENT));
    });
  }

  const totalProtein = items.reduce((sum, item) => sum + item.protein, 0);
  needId<HTMLSpanElement>('nutrition-total-protein').textContent = `${totalProtein} g`;
  needId<HTMLSpanElement>('nutrition-total-kcal').textContent = `${Math.round(
    items.reduce((sum, item) => sum + item.calories, 0),
  )} kcal`;

  const target = db.settings.proteinTarget > 0 ? db.settings.proteinTarget : 160;
  needId<HTMLSpanElement>('nutrition-target-value').textContent = `${target} g`;
  const fill = Math.min(100, (totalProtein / target) * 100);
  const barFill = needId<HTMLElement>('nutrition-bar-fill');
  barFill.style.width = `${fill}%`;
  barFill.classList.toggle('is-done', fill >= 100);
}

export function initNutritionLog(): void {
  render();

  // Re-render sur changement des données nutritionnelles.
  document.addEventListener(NUTRITION_DATA_CHANGED_EVENT, render);
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initNutritionLog();