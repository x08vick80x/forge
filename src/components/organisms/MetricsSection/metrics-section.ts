// Runtime du panneau Métriques : deload 56 jours, saisie des mesures et
// courbes poids/tour max, export InBody en CSV.

import type { InBodyScan, MetricPoint } from '@/types/db';
import { prepareCanvas, themeColor } from '@/utils/canvas';
import { addDays, todayIso } from '@/utils/dates';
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

function bindDeloadInput(): void {
  const input = needId<HTMLInputElement>('deload-date');

  input.addEventListener('change', () => {
    const db = getDb();
    db.settings.deloadDate = input.value || null;
    saveDb(db);
    renderDeload();
  });
}

function renderChart(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('.metrics__chart');
  if (!canvas) return;

  const ctx = prepareCanvas(canvas, 160);
  if (!ctx) return;

  const db = getDb();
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

function bindMetricForm(): void {
  const form = needId<HTMLFormElement>('metric-form');

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const dateInput = needId<HTMLInputElement>('metric-date');
    const waistInput = needId<HTMLInputElement>('metric-waist');
    const weightInput = needId<HTMLInputElement>('metric-weight');

    const waistCm = Number(waistInput.value);
    const weightKg = Number(weightInput.value);
    if (Number.isNaN(waistCm) && Number.isNaN(weightKg)) {
      window.alert('Renseigne au moins une mesure (tour max ou poids).');
      return;
    }

    const db = getDb();
    const point: MetricPoint = {
      date: dateInput.value || todayIso(),
      weightKg: Number.isNaN(weightKg) ? null : weightKg,
      waistCm: Number.isNaN(waistCm) ? null : waistCm,
    };

    db.metrics.points.push(point);
    saveDb(db);

    form.reset();
    renderChart();
  });
}

function bindScanExport(scans: readonly InBodyScan[]): void {
  const button = document.querySelector<HTMLButtonElement>('#scan-export');
  if (!button) return;

  button.addEventListener('click', () => {
    const rows = scans.map((scan) => `${scan.date};${scan.bfPct};${scan.fatMassKg ?? ''}`);
    const csv = ['date;bf_pct;fat_mass_kg', ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inbody-scans-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

export function initMetricsSection(): void {
  renderDeload();
  bindDeloadInput();
  bindMetricForm();

  // La liste des scans est rendue côté serveur ; on récupère la même donnée
  // depuis le DOM pour l'export CSV sans duplication de sources.
  const scans = Array.from(document.querySelectorAll<HTMLElement>('.metrics__scan'));
  const parsed: InBodyScan[] = scans.map((element) => {
    const date = element.querySelector<HTMLElement>('.metrics__scan-date')?.textContent ?? '';
    const valueText = element.querySelector<HTMLElement>('.metrics__scan-value')?.textContent ?? '';
    const subText = element.querySelector<HTMLElement>('.metrics__scan-sub')?.textContent ?? '';
    const bfPct = Number(valueText.replace(/[^\d.]/g, ''));
    const fatMassKg = Number(subText.replace(/[^\d.]/g, ''));
    return { date, bfPct: Number.isNaN(bfPct) ? 0 : bfPct, fatMassKg: Number.isNaN(fatMassKg) ? null : fatMassKg };
  }).filter((scan) => scan.date !== '');

  bindScanExport(parsed);

  window.addEventListener('resize', renderChart);
  renderChart();
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initMetricsSection();