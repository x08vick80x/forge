# Preference — Code conventions (all languages)

## File and folder naming

| Thing | Convention | Example `[EXISTANT]` |
|---|---|---|
| Component folder + files | PascalCase | `ProgrammeSection/ProgrammeSection.ts` |
| Client module file name | PascalCase, matching its component | `Tabs.ts`, not `tabs.ts` (the older kebab convention is abandoned) |
| CSS classes and element ids | kebab-case BEM | `.nutrition-log__item-remove`, `id="custom-name"` |
| Embedded data files | lowercase singular JSON | `programme.json`, `foods.json`, `scans.json` |
| SCSS partials inside a component | `_name.scss` under `styles/` | `ProgrammeSection/styles/_runner.scss` |

Case mismatches are not cosmetic: Windows is case-insensitive and Vercel is not, so a committed filename whose casing differs from its import path resolves locally and 404s in production. `../tests/module-wiring.test.mjs` compares git's recorded casing with files on disk for exactly this reason `[EXISTANT]`.

## Comments: why, not what

`[RECOMMANDÉ]` Comment a rule, a contract or a trap — never restate the next line. Comments carrying real weight here explain non-obvious constraints: "`app-section` is the hook `Tabs.ts` uses", "the skeleton no longer has a date field", "`<p>` inside a `<button>` is invalid HTML", "one name per concept (`programSessions` vs `sessions`)".

## No dead code — and the known exceptions to clean up

`[EXISTANT]` Definitions with no caller today; remove or wire them when you next touch the file instead of expanding them:

| Item | Situation |
|---|---|
| `escapeHtml()` in `../src/utils/dom.ts` | Defined, never used; its intended use is escaping user-entered food names. |
| `downloadBackup()`, `parseBackup()`, `exportBackup()` in `../src/utils/storage.ts` | Defined, no UI calls them (the header controls were removed). |
| `../src/types/tracker.ts` | Orphaned duplicate of `db.ts`. |

Also `[EXISTANT]`: stray build/scratch artefacts are tracked in git (`_pwtest.mjs`, `dom-nutrition.html`, `lintout.txt`). Propose removing or ignoring them through an ADR; do not add more scratch files.

## No duplication without a reason

`[RECOMMANDÉ]` Prefer one named source of truth over repeating a value across template and script: `REST_PRESETS` in TS supplies both values and labels that markup then reads through `data-rest`. A default repeated across three places — `160` in `defaultDb()` (`../src/utils/storage.ts`), plus the same guard `db.settings.proteinTarget > 0 ? … : 160` in `NutritionChart.ts#render` and `NutritionLog.ts#render` — is worth consolidating into one value or constant `[RECOMMANDÉ]`. Today a zero target displays as 160 g while storage still holds 0, so the two numbers can disagree.

An atomic class copied into a molecule to look identical is not duplication-safe: it reproduces the bug the atom exists to remove (see [Front CSS](./preference-front-css.md)).

## No dependency added without justification

`[EXISTANT]` Two runtime packages only. Client bundles cannot use them anyway (dependencies are inlined; Node built-ins are unavailable). Any addition needs a written reason: what it removes, which file shrinks, and how offline behaviour survives it.

## SVG icons as a sprite

`[ABSENT]` No icon system exists today `[EXISTANT]`: `Logo.astro` and the runner close button carry inline `<svg>`. Adopting a sprite needs one build-time step (esbuild or an Astro integration) plus a documented rule for which markup references it — record that as an ADR before implementing, so the choice is not made file by file.

## Commit shape

`[EXISTANT]` Conventional commits are already in history (`fix(field):`, `style(field):`, `docs(knowledge):`). Keep the scope narrow: one behaviour change per commit, and update the matching knowledge document in the same commit when it changes.
