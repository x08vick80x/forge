// Types partagés entre les modules runtime et les composants.

export type SetEffort = 'facile' | 'normal' | 'dur' | 'echec';

export type SetLog = { weightKg: number; reps: number; effort?: SetEffort };

export type SessionEntry = {
  sets: SetLog[];
  rir?: string;
};

// Clé de session : ISO date 'YYYY-MM-DD'. Sous-clé : identifiant d'exercice.
export type SessionLog = Record<string, Record<string, SessionEntry>>;

export type NutritionItem = {
  id: number;
  name: string;
  calories: number;
  protein: number;
};

export type MetricPoint = {
  date: string;
  weightKg?: number | null;
  waistCm?: number | null;
};

export type InBodyScan = {
  date: string;
  bfPct: number;
  fatMassKg?: number | null;
};

export type Settings = {
  proteinTarget: number;
  deloadDate?: string | null;
};

export type TrackerDB = {
  version: 1;
  sessions: SessionLog;
  nutrition: Record<string, NutritionItem[]>;
  settings: Settings;
  metrics: { points: MetricPoint[]; scans: InBodyScan[] };
};
