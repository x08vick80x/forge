// Contrat d'événements inter-molecules. Chaque module client est bundlé
// isolément par esbuild : un bundle ne peut pas importer un autre (ses dépendances
// sont inlinées dans sa sortie). Les échanges passent donc par des événements DOM,
// avec un détail typé ici — producteur et consommateur doivent rester synchrones.

import type { MetricPoint } from '@/types/db';

/** Émis par MetricForm après une mesure consignée ; écouté par EvolutionChart. */
export const MEASURE_ADDED_EVENT = 'forge:measure-added';

export interface MeasureAddedDetail {
  /** Point de mesure enregistré (date ISO + valeurs connues). */
  point: MetricPoint;
}

/** Émis par toute molecule de Nutrition qui écrit dans le storage
 * (ajout d'aliment, suppression d'aliment, changement de cible).
 * Écouté par NutritionLog (re-render) et NutritionChart (redraw). */
export const NUTRITION_DATA_CHANGED_EVENT = 'forge:nutrition-data-changed';

/** Typage du détail d'un événement porteur (documenté ci-dessus). */
export type ForgeEventMap = {
  [MEASURE_ADDED_EVENT]: CustomEvent<MeasureAddedDetail>;
  [NUTRITION_DATA_CHANGED_EVENT]: CustomEvent<undefined>;
};