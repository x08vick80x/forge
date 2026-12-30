// Dates : pas de Date UTC glissée dans les clés ISO (on garde l'heure locale).
const MS_PER_DAY = 86_400_000;

export function toIsoDate(d: Date): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return toIsoDate(new Date(d.getTime() + days * MS_PER_DAY));
}

export const WEEKDAY_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'] as const;

/** Initiale courte du jour pour les graphiques (index = day-of-week local). */
export function dayInitial(iso: string): string {
  return DAY_INITIALS[new Date(`${iso}T12:00:00`).getDay()] ?? '';
}

const DAY_INITIALS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'] as const;

// Week-end (samedi ou dimanche) pour colorer les barres hebdo.
export function isWeekend(iso: string): boolean {
  const d = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return d === 0 || d === 6;
}

/** Nom long du jour en majuscules (titres de séances, journal). */
export function weekdayName(iso: string): string {
  const names = ['DIMANCHE', 'LUNDI', 'MARDI', 'MERCREDI', 'JEUDI', 'VENDREDI', 'SAMEDI'] as const;
  return names[new Date(`${iso}T12:00:00`).getDay()] ?? '';
}
