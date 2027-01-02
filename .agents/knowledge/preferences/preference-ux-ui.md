# Preference — UX / UI

## Mobile-first by construction

`[EXISTANT]` One narrow column on the phone, widening slowly through the three mixins of [preference-front-css](./preference-front-css.md). The app is used at the gym with one hand; a control that is comfortable at 1024 px must still be reachable by a thumb at 390 px.

## States: every panel must say something when it has nothing to say

| State | Where it exists today `[EXISTANT]` | Gap to close `[RECOMMANDÉ]` |
|---|---|---|
| Absence of data | Journal hint "Aucune séance archivée pour l'instant — une entrée apparaît ici dès qu'une séance est enregistrée" (`ProgrammeSection.ts#refreshJournal`), deload default text in `Deload.astro`, evolution chart message "Ajoute au moins 2 mesures pour voir la courbe." (`EvolutionChart.ts#paint`) | No equivalent for an empty nutrition day (`NutritionLog.ts` renders totals with an empty list and no hint) or an empty scan list (`ScanHistory.astro` maps the array, producing a bare `<ul>`) |
| Validation failure | Native constraints on inputs (`min="1"`, `step="0.1"`); `MetricForm.ts#submit` shows `window.alert()` when both weight and waist are empty | Replace the blocking `alert` with an inline, non-blocking message `[RECOMMANDÉ]` |
| Success / feedback | Rest-timer ring and counters in the runner; protein/kcal totals and progress bar update after each add (`NutritionLog.ts#render`) | No transient confirmation of a write outside the runner flow |
| Error | Corrupt JSON caught silently by `loadDb()` (`../src/utils/storage.ts`), falling back to defaults | A visible, recoverable message beats a silent reset `[RECOMMANDÉ]` |

No panel has a loading state, and none needs one: there is no network request at runtime `[EXISTANT]`. Do not add spinners that promise activity which can never happen.

## Accessibility as part of every change

`[EXISTANT]` `.sr-only` for labels with no visible text, explicit `aria-label` on icon-only buttons (close, remove scan), `:focus-visible` outline in the token colour, tabs owning their panel semantics.

Rules to hold: a label must be reachable by a screen reader without duplicating the visible one; focus stays inside an overlay while it is open (`ProgrammeSection.ts` locks scroll and restores focus); anything toggled with `hidden` must also leave the tab order.

## PWA navigation expectations

`[EXISTANT]` There is no router: `index.astro` renders all three panels at once, `Tabs.ts` hides inactive ones and syncs the URL hash (`#/nutrition`). Tabs are buttons, not links `[EXISTANT]`.

Design consequences to keep assuming:
- Deep links arrive as a hash on first load, so panel state must survive a reload and a service-worker restart.
- No back/forward navigation exists, so nothing may depend on it.
- Offline is the normal case, not an edge case: no loading spinner may promise network activity that will never happen `[RECOMMANDÉ]`.

## Interaction rhythm in the training flow

`[EXISTANT]` The runner is a sequence (ready → rest → done → recap), each stage has its own progress counter, and closing mid-session asks for an explicit choice between keeping what was logged and discarding it. Do not shorten that confirmation: it is what protects "one planned set is not one performed set".

## Visual language `[EXISTANT]`

Dark-first (`data-theme="dark"`), Space Grotesk for display text, a warm accent plus violet and warning used consistently — warning means target missed or stalled, never decoration. Charts read colours from CSS custom properties through `../src/utils/canvas.ts#themeColor`, so a theme change needs no canvas edit.

## Checklist before calling UI work done

Open the page in a browser at phone, tablet and desktop widths, click every tab, and run one training session end to end `[EXISTANT]` — unit tests prove code ran, not that the screen looks right ([Feature development](../workflows/feature-development.md#4-verification)).
