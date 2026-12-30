// astro.config.mjs — le plugin PWA attend du JS ; si tu passes en .ts,
// garde la m\u00eame config et retire l'extension.
import { defineConfig } from 'astro/config';
import pwa from '@vite-pwa/astro';
import clientBundles from './vite-plugins/client-bundles.mjs';

export default defineConfig({
  // Pas besoin de `site` : toutes les URLs du build sont relatives (/icons, /sw.js,
  // /client/*), donc le dist fonctionne sur n'importe quel domaine (Vercel inclus).
  // build: { inlineStylesheets: 'always' }, // une seule feuille de styles
  vite: {
    resolve: { alias: { '@': '/src' } },

    // astro/scss/ts par composant : chaque .ts client devient /client/<name>.js
    plugins: [clientBundles()],
  },
  integrations: [
    pwa({
      registerType: 'autoUpdate',
      // Le manifest PWA est un fichier statique dans public/ : @vite-pwa/astro ne l'émet
      // pas ici (son générateur d'assets optionnel n'est pas installé), donc on le sert
      // nous-mêmes — aucune collision possible.
      workbox: {
        // Pr\u00e9cache tout l'app shell ; le reste navigue en mode offline-first.
        globPatterns: ['**/*.{js,css,html,png,jpg,svg,woff2,webmanifest}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
