// Runtime du panneau Nutrition : cibles protéiques, aliments rapides,
// saisie libre, liste du jour et graphique des 7 derniers jours.

import type { NutritionItem } from '@/types/db';
import { addDays, dayInitial, isWeekend, todayIso } from '@/utils/dates';
import { prepareCanvas, themeColor } from '@/utils/canvas';
import { getDb, saveDb } from '@/utils/storage';
import { needId } from '@/utils/dom';

function renderItems(): void {
  const db = getDb();
  const iso = todayIso();
  const items = db.nutrition[iso] ?? [];
  const list = needId<HTMLUListElement>('nutrition-list');

  list.replaceChildren(...items.map((item, index) => {
    const li = document.createElement('li');
    li.className = 'nutrition__item';
    li.innerHTML = `
      <span class="nutrition__item-name">${item.name}</span>
      <span class="nutrition__item-macros">${item.calories} kcal · ${item.protein} g prot.</span>
      <button type="button" class="nutrition__item-remove" data-index="${index}" aria-label="Supprimer">
        ✕
      </button>
    `;
    return li;
  }));

  const removeButtons = list.querySelectorAll<HTMLButtonElement>('.nutrition__item-remove');
  for (const button of removeButtons) {
    const index = Number(button.dataset.index);
    if (!Number.isFinite(index)) continue;
    button.addEventListener('click', () => {
      db.nutrition[iso] = items.filter((_, i) => i !== index);
      saveDb(db);
      renderItems();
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

function renderWeekChart(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('.nutrition__chart');
  if (!canvas) return;

  const ctx = prepareCanvas(canvas, 140);
  if (!ctx) return;

  const db = getDb();
  const today = todayIso();
  // Du plus ancien (6 jours avant) au plus récent (aujourd'hui).
  const days: readonly string[] = Array.from({ length: 7 }, (_, k) => addDays(today, -(6 - k)));

  const values = days.map((iso) => {
    const items = db.nutrition[iso] ?? [];
    return items.reduce((sum, item) => sum + item.protein, 0);
  });

  const target = db.settings.proteinTarget > 0 ? db.settings.proteinTarget : 160;
  const maxP = Math.max(target, ...values, 1);
  const w = canvas.clientWidth || 320;
  const h = 140;
  const barW = (w / days.length) * 0.55;

  ctx.clearRect(0, 0, w, h);

  // Ligne cible en pointillés.
  ctx.strokeStyle = themeColor('warn');
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  const targetY = h - (target / maxP) * (h - 20) - 10;
  ctx.moveTo(0, targetY);
  ctx.lineTo(w, targetY);
  ctx.stroke();
  ctx.setLineDash([]);

  days.forEach((iso, index) => {
    const value = values[index] ?? 0;
    const x = (w / days.length) * index + (w / days.length - barW) / 2;
    const barH = Math.max(2, (value / maxP) * (h - 20));
    ctx.fillStyle = isWeekend(iso) ? themeColor('violet') : themeColor('accent');
    ctx.fillRect(x, h - barH - 10, barW, barH);

    ctx.fillStyle = themeColor('muted'); // libellés de jours
    ctx.font = "600 10px 'Space Grotesk', system-ui, sans-serif"; // pas de var() sur canvas
    ctx.textAlign = 'center';
    ctx.fillText(dayInitial(iso), x + barW / 2, h - 2);
  });
}

function bindQuickFoods(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('.nutrition__food-btn');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const name = button.querySelector<HTMLElement>('.nutrition__food-name')?.textContent ?? 'Aliment';
      const kcal = Number(button.dataset.kcal ?? 0);
      const protein = Number(button.dataset.protein ?? 0);

      const item: NutritionItem = { id: Date.now(), name, calories: Math.max(0, kcal), protein: Math.max(0, protein) };
      const db = getDb();
      db.nutrition[todayIso()] = [...(db.nutrition[todayIso()] ?? []), item];
      saveDb(db);

      renderItems();
    });
  }
}

function bindCustomForm(): void {
  const form = document.querySelector<HTMLFormElement>('.nutrition__custom');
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
    renderItems();
  });
}

function bindProteinTarget(): void {
  const input = document.querySelector<HTMLInputElement>('.nutrition__target-input');
  if (!input) return;

  const db = getDb();
  const target = db.settings.proteinTarget;
  // Le template affiche une valeur par défaut ; on aligne sur la base réelle.
  if (Number(input.value) !== target) input.value = String(target);

  const sync = (): void => {
    const value = Math.max(0, Number(input.value) || 0);
    const db = getDb();
    db.settings.proteinTarget = value;
    saveDb(db);
    renderItems();
    renderWeekChart();
  };

  input.addEventListener('change', sync);
}

export function initNutritionSection(): void {
  bindProteinTarget();
  bindQuickFoods();
  bindCustomForm();
  renderItems();

  window.addEventListener('resize', renderWeekChart);
  renderWeekChart();
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initNutritionSection();