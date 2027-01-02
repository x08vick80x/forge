# Preference — Front JavaScript / TypeScript

Applies to `../src/**/*.ts` (the client runtime files bundled by the plugin).

## Server template first, script second

`[EXISTANT]` Static structure belongs in `.astro`: markup, BEM classes, element ids, data attributes and static values are written there. A `.ts` file only reads those anchors and changes them at runtime. Never generate markup that could be a template — `ProgrammeSection.ts` builds journal entries with `createElement`, and its header states it as a rule; the one place that injects HTML (`NutritionLog.ts#render`) is a known gap, not a precedent `[RECOMMANDÉ]`.

## One client module per molecule, self-initialising

`[EXISTANT]` Each `../src/components/**/*.ts` is bundled on its own by `vite-plugins/client-bundles.mjs` into `/client/<Name>.js`, referenced from the template at that URL. Consequences you must respect:

- The file exports an `init*()` function and calls it at the bottom, because `type="module"` scripts are deferred and the DOM is then parsed.
- No cross-module `import`: dependencies are inlined into each bundle, so a module cannot import a sibling or any Node built-in (`node:fs`, `path`). Share through the DOM contract or `../src/utils/events.ts`.
- Renaming `<Name>.ts` changes the public URL — template plus tests must move in the same commit.

## Native browser APIs and native HTML elements first

Prefer what the platform gives you before adding a layer `[RECOMMANDÉ]`:

| Need | Existing choice `[EXISTANT]` | Available alternative not used yet |
|---|---|---|
| Persisted state | `localStorage` via `../src/utils/storage.ts` | IndexedDB (open decision — [technical stack](../architecture/technical-stack.md#open-decisions)) |
| Animation loop | `requestAnimationFrame`, never `setTimeout`, for the rest timer and progress ring | CSS transitions / animations |
| Charts | Canvas 2D with a DPR-safe helper in `../src/utils/canvas.ts` | Chart library (open decision) |
| File download | `Blob` + `<a download>` (`ScanHistory.ts` CSV export) | — |
| Modal confirmation | `<dialog>` is **not** used `[ABSENT]`; `RunnerConfirm.astro` is a hidden overlay, and `MetricForm.ts` uses `window.alert()` for validation errors | `<dialog>` + `showModal()` removes custom backdrop and focus handling |
| Form validation | Native `type="number"`, `min`, `step` on the input | Constraint API, `reportValidity()` |

Adding a dependency requires written justification in the commit or ADR; today only two runtime packages exist (`astro`, `@vite-pwa/astro`) `[EXISTANT]`.

## Business logic separated from interface

`[RECOMMANDÉ]` The split enforced by current code:

- Reading and writing persisted state: `../src/utils/storage.ts` only.
- Pure helpers with no DOM dependency: `dates.ts`, `dom.ts`, `canvas.ts`, `events.ts`.
- Domain rules (effort labels, stall detection, journal date grouping): local to `ProgrammeSection.ts`, since they depend on nothing beyond the DB.

A molecule touches its own elements and emits an event once it wrote something; consumers re-read storage and redraw. Do not pass live DOM references between molecules, and do not let one module reach into another's ids `[EXISTANT]`.

The emitter is the single source of truth: never write state a second time beside it. A consumer that recomputes what the emitter already knows diverges silently — `NutritionLog` used to receive `{ date, entries }` and rebuild its own rows, which produced "nothing shows up in the journal" `[RECOMMANDÉ]`.

Classes that act as JS hooks are a separate category: never delete them "because nobody reads them any more". `.app-section` is the contract between `Tabs.ts` and the panel sections; dropping it makes a panel inert with no error at all `[RECOMMANDÉ]`. Renaming one touches CSS + TS + tests together.

## Events as the contract

`[EXISTANT]` `../src/utils/events.ts` declares typed detail interfaces next to each event name. A producer emits a **complete, render-ready payload**; consumers paint and never recompute domain data from it (`MeasureAddedDetail` carries the whole `MetricPoint`). That keeps rendering cheap across modules that cannot import each other.

The mirror of this rule is equally load-bearing `[RECOMMANDÉ]`: **initial state comes from props, never from what the DOM happens to contain.** A molecule must render according to its props even when the container looks empty. The counter-example that cost a regression here rendered "no data" on an empty container while the store did hold entries — UI contradicting state. This rule is guarded by no unit assertion (the suite is shimmed, not rendered), so it is only catchable in a browser or via an explicit test of the empty-state path `[RECOMMANDÉ]`.

## Event handling and errors

- Bind listeners once at init, not per state change `[EXISTANT]`: a phase change or a re-render cannot double-bind.
- Delegate where markup is dynamic: a container listener plus `event.target.closest()` beats attaching to every child.
- Read values through `dataset` and validate with `Number.isFinite`; do not trust casts (`ProgrammeSection.ts#stallWeight`).
- Fail loudly on missing anchors, silent on corrupt optional state `[EXISTANT]`: `needId()` throws so a renamed id cannot pass review unnoticed; `loadDb()` catches JSON errors and falls back to defaults so one broken entry does not blank the app. When you catch, assert the expected result afterwards — a swallowed parse once made "zero rows exported" look like success for a whole test cycle (see [Bug fixing](../workflows/bug-fixing.md)).

## Avoid unnecessary abstraction

`[RECOMMANDÉ]` Do not introduce a state store, a component framework or a generic "form engine". Three panels and ten molecules are served by plain functions plus ids. An abstraction earns its place only when it removes code that has genuinely duplicated more than once in this repository.
