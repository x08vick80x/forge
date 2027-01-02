// Rendus canvas : échelle devicePixelRatio + lecture des couleurs de thème.
// Le canvas ne doit jamais coder en dur les couleurs : elles suivent le
// variable --token du thème actif (voir src/styles/_themes.scss).

import type { ThemeMode } from '@/types/ui';

const COLOR_TOKENS = {
  accent: '--accent',
  warn: '--warn',
  violet: '--violet-lite',
  muted: '--text-muted',
} as const;

/** Renvoie la couleur du token de thème, avec repli sûr si le CSS n'est pas chargé. */
export function themeColor(token: keyof typeof COLOR_TOKENS): string {
  const root = getComputedStyle(document.documentElement);
  const value = root.getPropertyValue(COLOR_TOKENS[token]).trim();
  // Replis hors thème : valeurs du thème sombre par défaut.
  return value === '' ? (token === 'muted' ? '#a9b1c6' : token === 'accent' ? '#ff6a3d' : '#7f1d28') : value;
}

/** Prépare un canvas HiDPI et renvoie le contexte ; null si pas de support.
 * clientWidth est lu une fois pour figer la géométrie du dessin. */
export function prepareCanvas(canvas: HTMLCanvasElement, cssHeight: number): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  ctx.scale(dpr, dpr);
  return ctx;
}

/** Police partagée par les molecules de graphique (pas de var() sur canvas).
 * Le même libellé est utilisé par EvolutionChart et NutritionChart. */
export const CHART_LABEL_FONT = "600 10px 'Space Grotesk', system-ui, sans-serif";

/** Cadre un canvas pour le dessin : préparation HiDPI (prepareCanvas), lecture
 * de la largeur CSS figée et effacement du fond. Renvoie null si le canvas est
 * indisponible ou non supporté — les deux molecules graphique sortent alors
 * sans dessiner. */
export function chartFrame(canvas: HTMLCanvasElement, cssHeight: number): { ctx: CanvasRenderingContext2D; w: number } | null {
  const ctx = prepareCanvas(canvas, cssHeight);
  if (!ctx) return null;
  const w = canvas.clientWidth || 320;
  ctx.clearRect(0, 0, w, cssHeight);
  return { ctx, w };
}

// dayInitial/weekdayName vivent dans utils/dates.ts (domaine date, pas canvas).

/** Mode de thème lu sur le document (source de vérité : data-theme). */
export function currentTheme(): ThemeMode {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}
