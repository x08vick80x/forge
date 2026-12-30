# 01 — Le projet

**Quoi.** PWA de suivi de musculation hors-ligne, trois sections : Programme (séances pré-remplies du jour), Nutrition (cibles protéiques, aliments rapides, graphique semaine), Métriques (déload, courbes tour max/poids, scans InBody).

**Qui / pour quoi.** Utilisateur personnel. Pas de backend : tout vit dans `localStorage` sous la clé unique `pwaFitnessTracker.v1`. Export/import JSON (toute la base) et CSV (scans uniquement) depuis le header.

**Données embarquées au build** (éditables à la main, jamais lu à runtime) :
- `src/data/programme.json` — exercices du plan par jour + calories/proteines des aliments rapides ;
- `src/data/foods.json`, `src/data/scans.json` — valeurs par défaut nutrition et scans InBody.

**Fonctionnalités clés à ne pas casser :**
1. Journal des séances : liste récapitulative des derniers entraînements, cliquable pour voir le détail ; une séance archivée vient du runner en cours qui la « ferme ».
2. Runner interactif en plein écran : pauses réglables (±10 s, preset 1/1:30/2/3/5 min), anneau SVG de chrono, effort par série dont les options incluent « échec », suggestion d'augmentation si le poids n'a pas bougé sur les 5 dernières séances.
3. Confirmation avant fermeture du runner : refuser → rien sauvegardé ; accepter → la séance part au journal.
4. Thème sombre par défaut, bascule claire/obscur dans le header (`data-theme` sur `<html>`, bootstrap avant paint dans `Layout.astro`).
5. URL partageable des onglets via hash (`#/nutrition`) — restaurée au chargement.

**Ce n'est pas :** une app multi-compte (pas de compte, pas d'auth), pas de sync serveur, données purement locales.