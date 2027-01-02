# Application architecture

## The shape of the application `[EXISTANT]`

```
src/pages/index.astro            single page; imports embedded JSON, composes three organisms
  layouts/Layout.astro           <html> shell: theme attribute set before paint, PWA registration script
    components/organisms/*       panel-level composition (pure markup + data-* contract)
      components/molecules/*     independent feature units (.astro / .scss / .ts)
        components/atoms/*       primitives reused everywhere (no runtime logic)
src/types/*.ts                   shapes of persisted and embedded data
src/utils/*.ts                   storage, dates, DOM guards, canvas helpers, event names
tests/*.mjs                      execution of the built bundles against a DOM shim
```

Data flows one way: embedded JSON → server props → DOM `data-*` attributes → client modules reading those anchors → `localStorage` writes → custom events on `document` → sibling molecules re-read storage and redraw `[EXISTANT]`.

There is no shared state object in memory. Each module reads `getDb()` again when it needs truth; a change made elsewhere only becomes visible through the events described below. That is deliberate: modules cannot import each other (`vite-plugins/client-bundles.mjs` bundles each file alone), so the DOM and the event bus are the only integration points `[EXISTANT]`.

## Component levels (Atomic Design) `[EXISTANT]`

| Level | Role | Examples |
|---|---|---|
| Atoms | Reused primitives, no logic | `Badge`, `Button`, `Card`, `Field`, `Label`, `Logo`, `SectionLabel` |
| Molecules | One feature unit, self-contained `.astro` + `.scss` (+ `.ts`) | `Deload`, `FoodLibrary`, `NutritionChart`, `ScanHistory`, … |
| Organisms | Panels and page sections; mostly markup that assembles molecules | `Header`, `Tabs`, `ProgrammeSection`, `Nutrition`, `Metrics` |

Two observed deviations worth knowing before copying a pattern `[EXISTANT]`:

- `JournalOverlay.astro`, `RunnerConfirm.astro` and `ProgrammeSessionCard.astro` live in the **organisms** folder although they are molecules by behaviour. They are part of one panel's runtime; treat them as panel-private, not reusable atoms.
- `ProgrammeSection.ts` is a single module driving four molecules (runner, journal, overlay, confirm). Panel state is shared inside that one file — do not expect to reach it from a sibling molecule without an event.

## The server/client split `[EXISTANT]`

- Server-rendered: everything static, plus props that come from build-time JSON.
- Client-side: interaction only. Each `src/components/**/*.ts` exports `init*()` and calls itself at module end (deferred scripts run after DOM parse).
- Wiring: `vite-plugins/client-bundles.mjs` rewrites `/client/<Name>.ts` requests to source in dev, and emits `/client/<Name>.js` bundles at build. Templates reference the built path (`<script type="module" src="/client/ProgrammeSection.js">`).

Consequences to respect: no cross-module imports; each bundle inlines its own copy of shared utils (a duplicate `getDb()` call per module is acceptable and intended); a renamed module changes a public URL.

## Integration points that must not be broken `[EXISTANT]`

| Contract | Declared where | Breakage symptom |
|---|---|---|
| Panel visibility hook | `.app-section` + `id="panel-<name>"` | Clicking a tab shows nothing, with no console error (documented in [Feature development](../workflows/feature-development.md#4-verification)) |
| DOM ids | `index.astro`, molecules' skeletons, and `needId()` calls in TS | `needId` throws at init, or the runtime silently does nothing |
| `data-*` attributes | Organism templates (`data-session`, `data-exercise-key`, `data-rest`, …) | Features read `undefined`; validation catches only some cases |
| Custom events + their detail types | `../src/utils/events.ts` | A consumer receives a payload it cannot render from |
| Storage key + schema | `STORAGE_KEY`, `TrackerDB` in `../src/types/db.ts` | Silent reset to defaults when the shape changes |

## Panels and hash routing `[EXISTANT]`

`index.astro` renders all three panels with `hidden` set on two of them. `Tabs.ts#initTabs` shows one, hides the others, and keeps `#/nutrition`, `#/metrics` in the URL so a deep link survives reload. Tabs are `<button role="tab" aria-selected>` elements — no navigation between pages exists, and none is planned `[ABSENT]`.

## Build-time vs runtime data `[EXISTANT]`

`index.astro` reads `../data/*.json` with `import.meta.glob` at build; those values arrive as props and are copied into the DOM. Runtime code never touches files. Adding a runtime file ingestion (CSV/JSON upload, platform import) would require a new feature plus a decision on storage and provenance — currently `[ABSENT]`.

## Tests are execution evidence, not proof of rendering `[EXISTANT]`

`node --test tests/` runs after `astro build`, against the bundles actually shipped in `dist/client/`. That catches missing wiring, orphan modules and case mismatches; it does not prove what a user sees. Visual verification at several widths is part of finishing any change — see section 4 of [feature development](../workflows/feature-development.md) and [qa-tester](../agents/qa-tester.knowledge.md).
