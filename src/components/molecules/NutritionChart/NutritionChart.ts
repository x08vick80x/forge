// Runtime du molecule « graphique des protéines » : histogramme canvas des
// 7 derniers jours. Redraw sur forge:nutrition-data-changed et sur resize.

import { NUTRITION_DATA_CHANGED_EVENT } from '@/utils/events';
import { addDays, dayInitial, isWeekend, todayIso } from '@/utils/dates';
import { chartFrame, CHART_LABEL_FONT, themeColor } from '@/utils/canvas';
import { getDb } from '@/utils/storage';

function render(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('.nutrition-chart__canvas');
  if (!canvas) return;

  const frame = chartFrame(canvas, 140);
  if (!frame) return;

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
  const { ctx, w } = frame;
  const h = 140;
  const barW = (w / days.length) * 0.55;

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
    ctx.font = CHART_LABEL_FONT;
    ctx.textAlign = 'center';
    ctx.fillText(dayInitial(iso), x + barW / 2, h - 2);
  });
}

export function initNutritionChart(): void {
  render();

  document.addEventListener(NUTRITION_DATA_CHANGED_EVENT, render);
  window.addEventListener('resize', render);
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initNutritionChart();