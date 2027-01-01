// Runtime de l'historique des scans : export CSV des données InBody.
// Les scans ne sont plus re-lus depuis le DOM rendu (regex sur les textes) mais
// reçus en une île JSON émise côté serveur par la molecule — un composant est
// alimenté par ses props, pas par ce que le navigateur affiche.

import type { InBodyScan } from '@/types/db';
import { todayIso } from '@/utils/dates';

/** Lit les scans sérialisés dans l'attribut data-scans de la liste. */
function readScans(): InBodyScan[] {
  const list = document.querySelector<HTMLUListElement>('#scan-list');
  const raw = list?.dataset.scans ?? '[]';
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InBodyScan[]) : [];
  } catch {
    // Attribut malformé : on retombe sur une liste vide, jamais sur une exception.
    return [];
  }
}

export function initScanHistory(): void {
  const button = document.querySelector<HTMLButtonElement>('#scan-export');
  if (!button) return;

  button.addEventListener('click', () => {
    const scans = readScans();
    const rows = scans.map((scan) => `${scan.date};${scan.bfPct};${scan.fatMassKg ?? ''}`);
    const csv = ['date;bf_pct;fat_mass_kg', ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inbody-scans-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

// Auto-initalisation (scripts « module » différés : DOM garanti parse).
initScanHistory();