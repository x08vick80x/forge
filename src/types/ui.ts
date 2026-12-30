// Types d'interface utilisateur : onglets et thème.

/** Section affichée par l'onglet actif (correspond à id="panel-X"). */
export type PanelKey = 'programme' | 'nutrition' | 'metrics';

/** Thème du document, synchronisé via [data-theme] sur <html>. */
export type ThemeMode = 'dark' | 'light';
