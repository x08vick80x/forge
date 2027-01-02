# Preference — TypeScript

Applies to `../src/**/*.ts` and the types they import.

## Compiler settings actually active `[EXISTANT]`

`../tsconfig.json` extends `astro/tsconfigs/strict`. Resolved via `tsc --showConfig`: `strict: true`, `target: "es2022"`, `moduleResolution: "bundler"`, `noEmit`, `verbatimModuleSyntax`, `isolatedModules`, `forceConsistentCasingInFileNames`, alias `@/*` → `./src/*`.

`[RECOMMANDÉ]` For accuracy: the base Astro config does **not** enable `noUncheckedIndexedAccess` or `noUnusedLocals` `[EXISTANT]`. Adding them globally changes many call sites (array reads, optional fields), so propose it as an ADR (`../architecture/adr/README.md`) with the migration cost attached — never quietly add them on a feature branch.

## No `any`

`[EXISTANT]` There is no `any`, `as any` or `any[]` anywhere under `../src`. Keep it that way:

- A missing anchor is never "unknown" — use `needId<HTMLButtonElement>('runner-weight')` and let it throw if absent.
- A value from a dataset is `string | undefined`; parse and narrow with `Number.isFinite`, do not cast.
- Query results that may be empty are narrowed by check, not assumed (`ProgrammeSection.ts#fillReadyStage` returns early).

## Types live in one place

`[EXISTANT]` `../src/types/db.ts` is the persistence contract (one canonical shape), re-exported from `../src/types/index.ts`. Define a data shape once and import it; inline object literals inside components are discouraged when an existing type covers them.

`[EXISTANT]` Known drift to resolve rather than extend: `../src/types/tracker.ts` declares overlapping shapes (`SessionEntry.rir?`, nullable metric fields) that the barrel does not export and no module imports. Treat it as stale — do not build on it; ask before removing or merging it (record it in [ADR index](../architecture/adr/README.md)).

## Contracts you cannot break silently

- `TrackerDB` version is the literal `1`. Changing field names, optionality or nesting is a migration question, not a rename `[EXISTANT]`.
- DOM element ids are part of the type surface: they appear in templates and inside `needId<HTMLElement>()`. Renaming one requires template + TS + tests together.
- Event detail interfaces in `../src/utils/events.ts` are exported types; producers must satisfy them at compile time.

## Naming inside a file

`[EXISTANT]` Module-level `const` for values the runtime also depends on (`SETS_PER_EXO`, `REST_PRESETS`) — these mirror markup through `data-*`, so one named source is what prevents drift. Plain interfaces are declared next to their use (`RunnerState`, `Ui`).

## Verification

`npm run verify` runs `npm run test` (`astro build && node --test tests/`), then `tsc --noEmit`, then `npx stylelint "src/**/*.scss"` `[EXISTANT]`. A change that compiles in the editor but fails `tsc --noEmit` is a real failure, not a false alarm.

Do not rely on `npm run check`: it starts with `astro check`, which fails in this workspace with `ERR_REQUIRE_ESM` from `@astrojs/language-server` `[EXISTANT]`.
