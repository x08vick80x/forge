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

/**
 * Une séance du programme : un bloc d'exercices jouable à la suite.
 * L'ordre est celui suggéré par défaut — l'utilisateur peut déplacer les
 * séances selon son planning, donc `id` est une clé de lookup stable et non
 * une position (ni le nom d'un jour).
 */
export interface ProgrammeSession {
  id: string;
  label: string;
  exercises: readonly Exercise[];
}

/** Contenu du programme embarqué (src/data/programme.json). */
export interface ProgrammeData {
  sessions: readonly ProgrammeSession[];
}
