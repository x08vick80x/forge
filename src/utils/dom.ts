// Petits helpers DOM, typés, pour éviter les casts de sécurité dans les
// composants. À garder minimal : uniquement ce qui est réellement réutilisé.

/** Retourne l'élément correspondant à un id ; si absent, c'est un bug du
 * template (mismatch script/DOM) — on le fait remonter plutôt que de faire
 * des `!` partout. Le type attendu est transmis via le paramètre générique. */
export function needId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Élément introuvable : #${id}`);
  return el as T;
}

/** Retourne le premier élément correspondant à un sélecteur ; null si absent.
 * Le typage générique permet de passer le type attendu : needEl<HTMLButtonElement>('.x') */
export function query<T extends HTMLElement>(selector: string, scope?: Element | Document): T | null {
  return (scope ?? document).querySelector(selector);
}

/** Échappement HTML minimal pour tout texte injecté via innerHTML. */
export function escapeHtml(value: string): string {
  const MAP: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return value.replace(/[&<>"]+/g, (c) => MAP[c] ?? c);
}
