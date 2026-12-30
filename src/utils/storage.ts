// Persistance localStorage : contrat de stockage unique pour toutes les sections.
// Une lecture ratée (corruption, old version) retombe sur la DB par défaut,
// jamais sur un plantage silencieux côté UI.

import type { InBodyScan, MetricPoint, NutritionItem, SessionEntry, Settings, TrackerDB } from '@/types/db';
import type { SetLog } from '@/types/training';

const STORAGE_KEY = 'pwaFitnessTracker.v1';

function defaultDb(): TrackerDB {
  return {
    version: 1,
    sessions: {},
    nutrition: {},
    settings: { proteinTarget: 160, deloadDate: null },
    metrics: { points: [], scans: [] },
  };
}

let cachedDb: TrackerDB | null = null;

export function loadDb(): TrackerDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultDb();
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return defaultDb();
    const base = defaultDb();
    return { ...base, ...(parsed as TrackerDB), settings: { ...base.settings, ...(parsed as TrackerDB).settings } };
  } catch {
    // JSON corrompu ou stockage indisponible : repart de la DB par défaut.
    return defaultDb();
  }
}

export function saveDb(next: TrackerDB): void {
  cachedDb = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function getDb(): TrackerDB {
  if (cachedDb === null) cachedDb = loadDb();
  return cachedDb;
}

// Ajoute un item nutrition à la date ISO donnée et renvoie le nouvel état.
export function addNutritionItem(iso: string, name: string, calories: number, protein: number): TrackerDB {
  const db = getDb();
  const items: NutritionItem[] = [...(db.nutrition[iso] ?? [])];
  items.push({ id: Date.now(), name, calories, protein });
  saveDb({ ...db, nutrition: { ...db.nutrition, [iso]: items } });
  return db;
}

// Export / import JSON (sauvegarde à emporter).
export function exportBackup(db: TrackerDB): string {
  return JSON.stringify(db, null, 2);
}

export function downloadBackup(db: TrackerDB): void {
  const blob = new Blob([exportBackup(db)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tracker-fitness-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Valide un JSON importé : renvoie la base si la forme minima est présente,
 * sinon null (pas d'exception — l'appelant gère l'erreur utilisateur). */
export function parseBackup(raw: string): TrackerDB | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const base = defaultDb();
  const parsedRaw = parsed as Partial<TrackerDB>;
  if (!Array.isArray(parsedRaw.sessions)) return null;
  return { ...base, ...(parsedRaw as TrackerDB), settings: { ...base.settings, ...(parsedRaw.settings ?? {}) } };
}

// ---- Opérations de domaine sur la DB (utilisées par les composants).

/** Enregistre toutes les séries d'un exercice pour une date ISO donnée. */
export function saveExerciseSets(exKey: string, date: string, sets: SetLog[]): void {
  const db = getDb();
  db.sessions[exKey] = { ...(db.sessions[exKey] ?? {}), [date]: { date, sets } };
  saveDb(db);
}

/** Supprime l'entrée du jour pour un exercice (abandon d'une séance). */
export function removeEntry(exKey: string, date: string): void {
  const db = getDb();
  const entryMap = db.sessions[exKey];
  if (!entryMap) return;
  delete entryMap[date];
  saveDb(db);
}

/** Dernière séance enregistrée pour un exercice, ou null si aucune. */
export function latestSessionEntry(exKey: string): SessionEntry | null {
  const db = getDb();
  const dates = Object.keys(db.sessions[exKey] ?? {});
  if (dates.length === 0) return null;
  dates.sort(); // clés ISO : le tri alphabétique est chronologique.
  const last = dates[dates.length - 1];
  return db.sessions[exKey][last] ?? null;
}

/** Charge max d'une série pour un exo, hors du jour exclu (PR antérieur). */
export function previousBestWeight(exKey: string, excludeDate: string): number {
  const db = getDb();
  return Object.keys(db.sessions[exKey] ?? {}).reduce((best, date) => {
    if (date === excludeDate) return best; // on compare à l'historique antérieur
    return Math.max(best, maxWeight(db.sessions[exKey][date]?.sets));
  }, 0);
}

/** Charge max d'une liste de séries. */
export function maxWeight(sets: readonly SetLog[] | undefined): number {
  return (sets ?? []).reduce((max, set) => Math.max(max, Number(set.weightKg) || 0), 0);
}
