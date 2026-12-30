// Domaine « entraînement » : programme embarqué au build, séries et ressenti.
// Ce sont les données statiques (programme.json) ; les types vivables dans la
// base localStorage sont dans ./db.ts.

/** Ressenti d'une série. « echec » = la série n'est pas terminée à l'échec. */
export type SetEffort = 'facile' | 'normal' | 'dur' | 'echec';

/** Une série saisie pendant une séance (runner). */
export interface SetLog {
  weightKg: number;
  reps: number;
  effort?: SetEffort;
}

/** Exercice du programme, avec clé unique pour indexer l'historique. */
export interface Exercise {
  key: string;
  name: string;
  target: string;
  note?: string | null;
}

/** Une journée d'entraînement (clé « lundi », libellé, exercices). */
export interface ProgramDay {
  id: string;
  label: string;
  exercises: readonly Exercise[];
}

/** Contenu du programme embarqué (src/data/programme.json). */
export interface ProgrammeData {
  days: readonly ProgramDay[];
}
