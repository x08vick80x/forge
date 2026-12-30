// Contrat de persistance localStorage : un seul format, unique pour toute
// l'application. Les collections sont volontairement mutables (le runtime les
// écrit), contrairement aux données du programme qui sont en lecture seule.

import type { SetEffort, SetLog } from './training';

/** Aliment consigné aujourd'hui (identifiant généré à l'ajout). */
export interface NutritionItem {
  id: number;
  name: string;
  calories: number;
  protein: number;
}

/** Aliment « rapide » du programme embarqué : sert uniquement à afficher.
 * Clé stable (foods.json), jamais stockée. */
export interface QuickFood {
  readonly id: string;
  name: string;
  calories: number;
  protein: number;
}

/** Mesure ponctuelle : tour max ou poids, à la date ISO donnée. */
export interface MetricPoint {
  date: string;
  weightKg?: number | null;
  waistCm?: number | null;
}

/** Scan InBody : pourcentage de masse grasse (et masse grasse si saisie). */
export interface InBodyScan {
  date: string;
  bfPct: number;
  fatMassKg?: number | null;
}

/** Réglages utilisateur persistés. */
export interface Settings {
  proteinTarget: number;
  deloadDate?: string | null;
}

/** Toutes les séries d'un exercice pour une date ISO ('YYYY-MM-DD'). */
export interface SessionEntry {
  date?: string;
  sets: SetLog[];
}

/** Hiérarchie de stockage : exo → date ISO. Sous-clé = identifiant d'exercice.
 * Exemple : { "curl-pupitre": { "2026-12-30": { ... } } }. */
export type SessionLog = Record<string, Record<string, SessionEntry>>;

/** Base complète persistée sous une seule clé localStorage. */
export interface TrackerDB {
  version: 1;
  sessions: SessionLog;
  nutrition: Record<string, NutritionItem[]>;
  settings: Settings;
  metrics: { points: MetricPoint[]; scans: InBodyScan[] };
}

/** Effort d'une série pour l'affichage (libellé du bouton). */
export const EFFORT_LABELS: ReadonlyArray<[SetEffort, string]> = [
  ['facile', 'FACILE'],
  ['normal', 'NORMAL'],
  ['dur', 'DUR'],
  ['echec', 'ÉCHEC'],
];

export function effortLabel(effort: SetEffort | undefined): string {
  return EFFORT_LABELS.find(([key]) => key === effort)?.[1] ?? '';
}
