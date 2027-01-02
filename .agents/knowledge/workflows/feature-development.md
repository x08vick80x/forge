# Workflow — Feature development

For anything that adds behaviour: a new molecule, a new panel feature, a change to how data is stored. Applies equally to edits of committed JSON (`programme.json`, `foods.json`, `scans.json`) since those ship to users through the build `[RECOMMANDÉ]`.

## 0. Environment setup (do this first)

Node is not on PATH in this workspace; it lives at `.toolchain/node-v20.18.0-win-x64` while `.nvmrc` pins `22` `[EXISTANT]`:

```bash
export PATH="/c/Unsloth Studio (Desktop)/Fitness/.toolchain/node-v20.18.0-win-x64:$PATH"
cd forge
npm install   # only if node_modules is missing
```

Run from the repository root (`forge/`), never from a subfolder `[RECOMMANDÉ]`.

## 1. Analyse before writing anything

- Read the domain document that owns the change: [workout](../domains/workout.md) · [programs](../domains/programs.md) · [nutrition](../domains/nutrition.md) · [body tracking](../domains/body-tracking.md) · [health integrations](../domains/health-integrations.md).
- Read the architecture pieces the change touches: [data model](../architecture/data-model.md) if it writes to storage, [application architecture](../architecture/application-architecture.md) if it adds or renames a file under `../src/components`.
- Grep for the concept before inventing a name: existing vocabulary (`programSessions`, `exerciseKey`, `touchedKeys`) is not decoration and renaming it has consequences.

Stop and ask the user if step 1 surfaces an unresolved decision rather than choosing one `[RECOMMANDÉ]` — see [open decisions](../architecture/technical-stack.md#open-decisions). Adding a backend, changing storage technology or introducing a library is never part of "implement this feature" unless asked.

## 2. Plan the file-level shape first

Decide and write down (in your reply to the user, not in a new document):

- Which level does the work belong to — atom, molecule or organism? (the "Component levels" section of [application architecture](../architecture/application-architecture.md))
- Does it need runtime logic? If yes: one `<Name>.ts` next to the template, exporting `init*()` and self-invoking at the bottom.
- Which existing event carries the notification, if any (`forge:nutrition-data-changed`, `forge:measure-added` in `../src/utils/events.ts`)? A new event needs a detail interface, not a bare name `[RECOMMANDÉ]`.
- What breaks if the feature is reverted: ids, classes, storage keys, data attributes.

## 3. Implement in this order

1. **Data first** if persistence changes: add the field to `../src/types/db.ts` with a comment explaining it, then to `defaultDb()` in `../src/utils/storage.ts`. New optional fields must stay optional or every existing user's stored JSON breaks on load `[RECOMMANDÉ]`.
2. **Markup**: `.astro` with BEM classes and stable ids; put static values in attributes (`data-*`) so scripts read configuration instead of hardcoding it. Never inject HTML from a script when a template could express it (`../src/components/organisms/ProgrammeSection/ProgrammeSection.ts#buildJournalEntry` is the model to copy).
3. **Styles**: token names only, mobile-first via the three mixins, declarations alphabetical inside the block. See [preference-front-css](../preferences/preference-front-css.md).
4. **Runtime**: `.ts` module, DOM reads through `needId<HTMLElement>()`, no cross-module imports, no Node built-ins `[EXISTANT]`.

One behaviour change per commit; conventional commit scope is the component (`feat(nutrition-log): …`, `[EXISTANT]` history shows `fix(field):`, `style(field):`).

## 4. Verification

| Step | Command / action | What it proves |
|---|---|---|
| Types | `npx tsc --noEmit` | The change compiles under strict mode; catches missing anchors typed as wrong shapes |
| Styles | `npx stylelint "src/**/*.scss"` (fix: `npm run lint:css:fix`) | No new `!important`, no hex outside tokens, ordering kept |
| Build + tests | `npm run test` (`astro build && node --test tests/`) | Templates render, modules are wired into the built bundles, no orphan module, no case mismatch against git |
| Full gate | `npm run verify` | All of the above plus stylelint in one pass `[EXISTANT]` |
| Visual | `npm run preview`, then open the page in a browser and check at phone (~390 px), tablet (~768 px) and desktop widths; click every tab; exercise the new path end to end. For layout work also run `_preview/cdp_scan.py` (see below). | The screen shows what it should show — **this step is not optional** `[EXISTANT]` (a past regression passed 22 unit assertions while the day's session never appeared on screen) |

`_preview/e2e-metrics.py` (Playwright, headless, already installed on this host) can drive the same check and write captures into `_preview/shots/`; treat it as a tool for repeatable visual checks, not as the reason to skip looking yourself `[RECOMMANDÉ]`.

For layout changes specifically there is a purpose-built probe: `_preview/cdp_scan.py` drives Chrome headless over stdlib CDP (no dependency) across seven viewport widths (`360/375/414/430/640/768/1024`), opens each panel and reports horizontal overflow plus height mismatches between controls on the same line. It exits non-zero if **any** single overflow remains, so its output is a number to read, not an impression `[RECOMMANDÉ]`. A scan that does not print counts therefore proves nothing.

If the service worker changes or `dist/client/*.js` URLs move, reload with cache cleared — an old cached bundle hides your edit until you do `[EXISTANT]`.

`_preview/` is gitignored `[EXISTANT]`: it is scratch space for exactly these checks, and nothing there is shipped. Two consequences `[RECOMMANDÉ]`: treat `_preview/*.py` as host-local tooling — a fresh clone will not have them, so do not assume they exist before checking; and never commit from inside `_preview/`, since an ignored file is easy to edit while forgetting what it contains.

## 5. Document what changed

- Update the domain document if a business rule moved; update [data model](../architecture/data-model.md) if the shape changed; note anything structural in [ADR index](../architecture/adr/README.md) only when it is a decision, not a description.
- Keep the knowledge base honest: a statement you could not verify in code must be marked `[ABSENT]` or `[RECOMMANDÉ]`, never presented as existing fact.
- A project-level human-facing document is not part of this corpus. If one is written at any point, keep it a pointer here rather than a second source of facts — two corpora that must be reconciled on every change decay faster than either one can stay accurate `[RECOMMANDÉ]`.

## Stop conditions

Stop and ask instead of guessing when the change: touches `TrackerDB` required fields (migration), adds a dependency, needs data that does not exist yet (platform integrations), or is blocked by one of the open decisions.
