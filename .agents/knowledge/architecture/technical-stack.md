# Technical stack

## What runs today `[EXISTANT]`

| Layer | Choice | Where it is enforced |
|---|---|---|
| Templating / structure | Astro 5 (`^5.16.0`), SSG, no adapter, `output: 'static'` | `../astro.config.mjs`, `../src/pages/index.astro` |
| Bundling | Vite (managed by Astro) + a local plugin that bundles each client module with esbuild | `vite-plugins/client-bundles.mjs`, wired in `astro.config.mjs` via `plugins` |
| Styling | SCSS (`sass ^1.87.0`) consumed through `styles/main.scss`; `lang="scss"` on `.astro` style blocks | `../src/styles/` |
| Types | TypeScript strict, checked without emitting | `../tsconfig.json`; part of `verify`, not a standalone script `[EXISTANT]` |
| Lint (CSS) | stylelint 16 + config-standard-scss + property-order plugin | `../.stylelintrc.json`; run as `npx stylelint "src/**/*.scss"`, or autofix with `npm run lint:css:fix` `[EXISTANT]` |
| Offline | `@vite-pwa/astro ^1.0.0` (workbox-style precache, `registerType: 'autoUpdate'`) | `../astro.config.mjs` pwa block; service worker registered in `index.astro` for production only |
| Tests | Node's built-in runner (`node --test tests/`, `.mjs` files), zero test dependencies, local DOM shim | `../tests/dom-shim.mjs`; `npm run test` is `astro build && node --test tests/` `[EXISTANT]` |

**Available scripts `[EXISTANT]`:** `dev`, `build`, `preview` (serves `dist/` on 127.0.0.1:4322), `check` (`astro check && tsc --noEmit` — broken here, see below), `test`, `verify` (`npm run test && tsc --noEmit && npx stylelint "src/**/*.scss"`), `lint:css:fix`, `style-check` (which is only `astro check && tsc --noEmit`, despite the name). There is no `type-check` or standalone `lint:css` script; do not invent one.

Language runtime: `>=20` per `package.json` `engines`; `.nvmrc` pins `22`. The Node actually installed in this workspace is `v20.18.0` and it lives at `.toolchain/node-v20.18.0-win-x64`, not on PATH — `[EXISTANT]` export that path before running npm commands (see [feature development](../workflows/feature-development.md)).

## Responsibility per technology

| Technology | Owns | Must not own |
|---|---|---|
| Astro templates | Markup, BEM classes, element ids, `data-*`, static props, SSR text | Behaviour. A `.ts` file is the only place a click can change state `[RECOMMANDÉ]`. |
| Client modules (`src/components/**/*.ts`) | Reading DOM anchors, changing them, emitting events, calling storage | Server-only code; cross-module imports (impossible by design) `[EXISTANT]`. |
| `vite-plugins/client-bundles.mjs` | Turning one TS file into `/client/<Name>.js`; mapping dev URLs back to source | Business decisions. It is the reason client modules cannot import each other or Node built-ins `[EXISTANT]`. |
| SCSS + tokens | Visual system (colours, spacing, radius, type) | Anything expressing application state. Theme switching is a data attribute on `<html>` set by `Layout.astro`, not by CSS `[EXISTANT]`. |
| `src/utils/` | Pure helpers and the single storage entry point | UI. A util that touches the DOM belongs in a client module `[RECOMMANDÉ]`. |
| `src/types/` | The shape of persisted and embedded data | Deriving display strings (that is `utils/dates.ts`) `[EXISTANT]`. |

## Known environment facts (not preferences)

- `npm run check` (`astro check`) fails in this workspace with `ERR_REQUIRE_ESM` from `@astrojs/language-server`; verification uses `npm run verify` instead (`tsc --noEmit` + stylelint + build + tests) `[EXISTANT]`.
- Node is not on PATH: prefix commands with the `.toolchain` binary directory `[EXISTANT]`.
- The dev server port can shift when 4322 is busy; `astro preview` serves from `dist/`, so a stale `dist/` will mask source changes `[RECOMMANDÉ]`.

## Open decisions

Nothing below has been chosen. Do not implement any of them as if it were already the plan; record each choice in an ADR (`../architecture/adr/README.md`) once taken `[EXISTANT]` rule: no invented decisions.

| # | Subject | Current state | Why it is still open |
|---|---|---|---|
| 1 | Backend (API, auth, hosting beyond static files) | None; pure SSG on Vercel `[EXISTANT]`. **Direction `[DIRECTION]`:** a login with per-user server-side storage is planned once the testing phase ends. Today it must stay local-only and offline-capable. | Provider, auth model (email/password vs OAuth vs magic link) and hosting are all undecided; the direction says *when*, not *how* — do not build against an assumed stack. |
| 2 | Database | `localStorage` single key `pwaFitnessTracker.v1`, version `1` `[EXISTANT]`. **Direction `[DIRECTION]`:** localStorage is acceptable while testing; it will not survive the move to a server. | Unknown whether multi-device or historical volume justifies IndexedDB, and unknown whether per-user rows live in one table or many. Any schema written now must be migratable to a server table without losing local data. |
| 3 | Local storage strategy (schema, migration, backups) | Single flat object, no migrations, backup helpers defined but unwired `[EXISTANT]` | Versioning and export/import policy were never specified. The planned server move makes a migration path mandatory at that point, so schema changes should stay additive `[RECOMMANDÉ]`. |
| 4 | Graphics library | Hand-rolled Canvas 2D in two charts, DPR-aware helper `../src/utils/canvas.ts` `[EXISTANT]` | No requirement yet beyond "show the trend"; a library would add weight to an offline-first bundle. |
| 5 | Sync architecture | Not present `[ABSENT]` | Depends on decision 1 and 2. Direction now exists (`[DIRECTION]`: server-backed once a login lands), so the open part is conflict rules and source of truth, not *whether* a server will exist. Offline-first still means local writes must survive while offline. |
| 6 | AI coaching architecture | Not present `[ABSENT]` (no LLM client, key handling or prompt code anywhere under `../src`) | Depends on a backend decision plus how estimated values must be labelled (see [health integrations](../domains/health-integrations.md)). No direction given yet. |

### What the owner's directions do and do not authorise `[DIRECTION]`

- Authorised now: keeping everything in `localStorage`, no login, no network call, no server dependency. Those remain true for the whole training pass.
- Not authorised now: designing a migration, adding an auth layer, picking a provider or a database. A direction on *later* work must not be implemented as *current* behaviour `[RECOMMANDÉ]` — this is exactly the failure mode the `[À DÉCIDER]` marker exists to prevent.
- Recorded here rather than in an ADR: a direction changes a priority, not a structure. Write the ADR when the choice is actually taken (`../architecture/adr/README.md`).

## Dependencies in use

Two runtime packages only: `astro`, `@vite-pwa/astro` `[EXISTANT]`. Dev dependencies are tooling (stylelint, typescript, sass). Any addition needs written justification — see [code conventions](../preferences/preference-code-conventions.md#no-dependency-added-without-justification).
