// Runtime du graph d'évolution : tracé des deux séries (poids / tour max) sur le
// canvas et redraw à chaque resize ou mesure enregistrée.

import type { TrackerDB } from '@/types/db';
import { MEASURE_ADDED_EVENT } from '@/utils/events';
import { prepareCanvas, themeColor } from '@/utils/canvas';
import { getDb, loadDb } from '@/utils/storage';

/** Dessine les courbes à partir d'un état de DB déjà lu. */
function paint(db: TrackerDB): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#evolution-chart');
  if (!canvas) return;

  const ctx = prepareCanvas(canvas, 160);
  if (!ctx) return;

  const points = [...db.metrics.points].sort((a, b) => a.date.localeCompare(b.date));
  const w = canvas.clientWidth || 320;
  const h = 160;
  const padTop = 16;
  const padBottom = 28;
  const plotH = h - padTop - padBottom;

  ctx.clearRect(0, 0, w, h);

  if (points.length < 2) {
    ctx.fillStyle = themeColor('muted');
    ctx.font = "600 12px 'Space Grotesk', system-ui, sans-serif"; // pas de var() sur canvas
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Ajoute au moins 2 mesures pour voir la courbe.', w / 2, h / 2);
    return;
  }

  const xFor = (index: number): number => ((index + 1) / (points.length + 1)) * w;

  // Chaque série a sa propre échelle (poids ~70-95 kg vs tour ~80-95 cm).
  const ranges = ['weightKg', 'waistCm'] as const;
  for (const key of ranges) {
    const values = points.map((point) => point[key]);
    const numbers = values.filter((value): value is number => value !== null && value !== undefined);
    if (numbers.length < 2) continue;

    let min = Math.min(...numbers);
    let max = Math.max(...numbers);
    if (min === max) { min -= 1; max += 1; } // pas d'axe à zéro si tout est plat

    ctx.strokeStyle = key === 'weightKg' ? themeColor('accent') : themeColor('warn');
    ctx.lineWidth = 2;
    ctx.beginPath();

    points.forEach((point, index) => {
      const value = point[key];
      if (value === null || value === undefined) return;
      const x = xFor(index);
      const y = h - padBottom - ((value - min) / (max - min)) * plotH;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();
  }

  // Libellés de dates sous l'axe.
  ctx.fillStyle = themeColor('muted');
  ctx.font = "600 10px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = 'center';
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (!point) continue;
    ctx.fillText(point.date.slice(5), xFor(index), h - 6);
  }
}

export function initEvolutionChart(): void {
  // getDb() sur init et sur resize : la même copie de storage.ts sert les deux,
  // donc le cache reste cohérent avec elle. loadDb() uniquement après l'émission
  // forge:measure-added — MetricForm écrit dans un autre bundle, donc sa copie de
  // storage.ts n'est pas visible ici et on doit relire le stockage frais.
  paint(getDb()); // Cache vierge au chargement : l'état lu est déjà frais.

  window.addEventListener('resize', () => paint(getDb()));
  document.addEventListener(MEASURE_ADDED_EVENT, () => paint(loadDb()));
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initEvolutionChart();