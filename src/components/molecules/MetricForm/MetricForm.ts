// Runtime du formulaire de mesures : validation de la saisie, consigne du point
// dans le storage et notification des autres molecules (le graphe d'évolution
// doit redessiner). Chaque molecule ne touche que ses propres éléments.

import type { MetricPoint } from '@/types/db';
import { MEASURE_ADDED_EVENT, type MeasureAddedDetail } from '@/utils/events';
import { todayIso } from '@/utils/dates';
import { getDb, saveDb } from '@/utils/storage';
import { needId } from '@/utils/dom';

export function initMetricForm(): void {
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

    // Le graphe vit dans un autre bundle : son cache module-level de storage n'est
    // pas partagé avec celui-ci, on notifie l'écriture plutôt que de la lui imposer.
    const detail: MeasureAddedDetail = { point };
    document.dispatchEvent(new CustomEvent(MEASURE_ADDED_EVENT, { detail }));
  });
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initMetricForm();