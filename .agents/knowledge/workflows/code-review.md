# Workflow — Code review

Review reads for regressions and for consistency with existing conventions, not for style opinions `[RECOMMANDÉ]`. Stylelint and `tsc` already catch the mechanical ones; the human pass looks for what those tools cannot see.

## Before reviewing: run the gate yourself

```bash
export PATH="/c/Unsloth Studio (Desktop)/Fitness/.toolchain/node-v20.18.0-win-x64:$PATH"
cd forge && npm run verify
```

If this fails, review the fix rather than the diff `[RECOMMANDÉ]`. Then open `npm run preview` and look at the page — reviewing a static diff without seeing rendered output cannot catch the class of bug that hid itself for weeks here ([Feature development](../workflows/feature-development.md#4-verification)).

## Checklist

### 1. Scope and intent
- One behaviour change per commit; unrelated formatting churn mixed into a fix is a review blocker `[RECOMMANDÉ]`.
- Does the diff match what was asked? A change that also renames ids or moves files needs explicit justification, because those are contracts (`../architecture/application-architecture.md#integration-points-that-must-not-be-broken`).

### 2. Types and safety
- No `any`, no cast where a check would do; dataset reads validated with `Number.isFinite` rather than trusted `[RECOMMANDÉ]`.
- Optional fields stay optional: adding a required field to `TrackerDB` forces a migration decision that review must not wave through silently (`../architecture/data-model.md`).
- Error handling: catch only for robustness, and assert the expected outcome after catching. Silent fallbacks in `loadDb()`/`readScans()` are acceptable; silent data loss is not `[RECOMMANDÉ]`.

### 3. XSS and injection — the one known live gap `[EXISTANT]`
- `../src/components/molecules/NutritionLog/NutritionLog.ts#render` builds items with `li.innerHTML` interpolating a user-entered food name; the escaping helper exists (`escapeHtml` in `../src/utils/dom.ts`) but is unused. Flag any new `innerHTML` that includes user data, and prefer `createElement`/`textContent` as done elsewhere `[RECOMMANDÉ]`.
- No new inline event handlers (`onclick=`) — all interaction goes through listeners bound once at init `[EXISTANT]`.

### 4. Architecture consistency
- Logic in `.ts`, markup in `.astro`; a script that rebuilds what the template could express is a review finding, not a preference `[RECOMMANDÉ]`.
- Client modules must not import each other or Node built-ins — such an import will fail at build time in this setup but should still be caught early (`vite-plugins/client-bundles.mjs`) `[EXISTANT]`.
- Cross-module communication only via typed events from `../src/utils/events.ts`; ad-hoc string event names are a finding `[RECOMMANDÉ]`.
- Domain rules stay inside the domain: effort labels and stall detection in the programme module, not in a util.

### 5. Performance (offline-app specific)
- No new per-frame work in `requestAnimationFrame` loops beyond what is drawn; timers and animation are already on rAF `[EXISTANT]`.
- Writes to storage batched rather than one `saveDb()` per keystroke; charts redraw on resize and events, not on every mutation they did not cause `[RECOMMANDÉ]`.
- New runtime dependencies justified in writing; each one is shipped to a device that must work offline `[RECOMMANDÉ]`.

### 6. Accessibility and responsive design
- Icon-only buttons carry `aria-label`; `.sr-only` labels exist where text is invisible (`../preferences/preference-ux-ui.md`).
- Focus trapped in overlays while open, scroll locked, focus restored on close `[EXISTANT]`.
- New controls reachable by a thumb at ~390 px and still readable at desktop width; no new `max-width:` media queries (the project uses three `min-width` mixins only) `[RECOMMANDÉ]`.

### 7. Non-regression
- Every panel still switches correctly, every existing event still fires on its consumers, every existing id still resolves — check that the touched component's neighbours were not changed silently.
- If a class or id was renamed: template + SCSS + TS + tests updated together, and casing consistent between git and disk `[EXISTANT]`.

## Verdict format

State findings in three groups and finish with the one thing you would change if the user asked for it: **blockers** (must fix before merge), **findings** (should fix soon, with file and line), **questions** (open decisions or missing business rules this change raises). Say which group is empty too — silence about absence reads as approval `[RECOMMANDÉ]`.
