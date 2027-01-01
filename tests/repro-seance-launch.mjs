// repro-seance-launch.mjs — parcours utilisateur « ▶ Lancer la séance » sur le
// bundle livré, sans framework de test (script manuel de diagnostic).
// DOM construit par dom-shim.createProgrammeSkeleton : même structure que les
// squelettes Astro, donc ce script échoue exactement là où l'écran échouerait.

import { createClock, installGlobals, createProgrammeSkeleton } from './dom-shim.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = path.resolve(__dirname, '..', 'dist', 'client', 'ProgrammeSection.js');

const sessions = [
  { id: 'p01', label: 'Pectoraux / Dos', exercises: [{ key: 'bench', name: 'Développé couché', target: '4 × 8' }] },
];

// 1) Squelette + globals AVANT l'import du bundle (le module s'auto-initalise).
const skeleton = createProgrammeSkeleton({ sessions });
installGlobals({ document: skeleton.document, clock: createClock() });
await import(pathToFileURL(BUNDLE).href);
console.log('1) Bundle chargé, init exécuté sans erreur');

// 2) Clic sur « ▶ Lancer la séance » (première séance).
skeleton.startButtons[0].click();
console.log('2) Clic envoyé sur le bouton de lancement');

const runner = skeleton.document.getElementById('session-runner');
const opened = !runner.hidden;
const phaseVisible = (phase) => !skeleton.stages[phase].hidden;
console.log(`3) Runner ouvert ?        ${opened}`);
console.log(`4) Scène visible : ready=${phaseVisible('ready')} rest=${phaseVisible('rest')} done=${phaseVisible('done')}`);
console.log(`5) body.runner-open ?     ${skeleton.body.classList.contains('runner-open')}`);

if (!opened || !phaseVisible('ready')) {
  console.log('❌ Le lancement coince — voir trace ci-dessus');
  process.exit(1);
}
console.log('✅ Chaîne clic → ouverture OK sur le bundle dist');
