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

/** Retourne le premier élément correspondant à un sélecteur CSS ; null si absent.
 * Le typage générique permet de passer le type attendu : query<HTMLButtonElement>('.x')
 *
 * Convention du projet : un identifiant nu (« session-runner ») est converti en
 * sélecteur « #session-runner ». querySelector('id') interprète l'identifiant
 * comme un nom de balise et retourne silencieusement null — c'est exactement
 * le type de bug qui rend une UI morte sans aucune erreur visible.
 * (On passe par querySelector('#…') plutôt que getElementById : la méthode est
 * uniquement définie sur Document, pas sur un Element passé en scope.) */
export function query<T extends HTMLElement>(selector: string, scope?: Element | Document): T | null {
  const base = (scope ?? document) as ParentNode;
  // Identifiant CSS valide (commence par une lettre, pas par # . [ : @ …) → id.
  if (/^[a-zA-Z][\w-]*$/.test(selector)) {
    return base.querySelector<T>(`#${selector}`);
  }
  return base.querySelector<T>(selector);
}

/** Échappement HTML minimal pour tout texte injecté via innerHTML. */
export function escapeHtml(value: string): string {
  const MAP: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return value.replace(/[&<>"]+/g, (c) => MAP[c] ?? c);
}
