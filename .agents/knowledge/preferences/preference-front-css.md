# Preference — Front CSS / SCSS

Applies to every file matching `../src/**/*.scss` and every class or id in `../src`.

## BEM strict

`.block__element--modifieur`, kebab-case, always. Nested forms are how the project expresses composition, not decoration: a sub-element hangs off its parent block with `&-subelement` (`ProgrammeSessionCard.scss`: `.programme-session-card { &__body { &-name {} } }`).

Rules actually enforced by stylelint in `../.stylelintrc.json` `[EXISTANT]`:

| Rule | Consequence |
|---|---|
| `selector-max-id: 0` | No styling selector may target a bare id; ids are DOM contracts, not hooks. |
| `color-no-hex` (disabled only in `_variables.scss` and `_themes.scss`) | Hex literals live in the token layer only. |
| `declaration-no-important` | One annotated exception allowed (`../src/styles/_base.scss`, `[hidden]`). Do not add a second. |
| `order/properties-alphabetical-order` | Declarations inside every block are alphabetical; keep it that way rather than grouping by category. |

Adding an unannotated `!important` is the most likely silent failure in this codebase: it wins everywhere and hides a real cascade bug from review.

## One folder per component, one block per file

`[EXISTANT]` A component owns its folder (`../src/components/<level>/<Name>/`) with `<Name>.astro`, `<Name>.scss`, plus `<Name>.ts` when it has runtime. The SCSS file is one BEM block: everything else lives inside it via nesting.

**Observed exception `[EXISTANT]`:** `ProgrammeSection` splits its styles into `styles/_shell.scss`, `_exercise.scss`, `_runner.scss`, `_recap.scss`, `_journal.scss`, `_session.scss`, `_effort.scss`. Each partial is still inside the `programme-section` block, so the block stays single; only file organisation differs. Reuse that pattern for another multi-stage component instead of growing one SCSS file past several hundred lines.

## Design tokens first

Read the token layer before writing any CSS `[EXISTANT]`:

1. `../src/styles/_variables.scss` — raw palette (`$bg-page`, `$text-primary`, `$accent`, `$violet`, `$warn`, `$ok`, `$radius-*`, `$space-*`). Hex is legal here and nowhere else.
2. `../src/styles/_themes.scss` — derives the CSS custom properties from those literals for both themes, including soft variants (`--accent-soft: color-mix(in srgb, var(--accent) 14%, transparent)`). No literal `rgba($x, .n)` survives.
3. Every consumer references a token by name; `$token: var(--token)` lets one name be used from both SCSS and TS.

Adding a colour means changing tokens first and letting themes propagate `[RECOMMANDÉ]`. Hand-picking a hex in a molecule is what stylelint `color-no-hex` exists to prevent.

## Mobile-first, three mixins only

`[EXISTANT]` Base rules are written for the phone, then `@use '@/styles/mixins' as *;`:

| Mixin | Breakpoint | Use |
|---|---|---|
| `wide-mobile` | `481px` and up | Anything needing a second column or more padding. |
| `tablet` | `768px` and up | Tablet layout adjustments. |
| `desktop` | `1024px` and up | Desktop-only refinement, e.g. `.journal-overlay__panel { max-width: 600px }`. |

There are no `max-width:` media queries anywhere in `../src/styles`: do not introduce them. Two or three breakpoints suffice because the layout is a single narrow column that widens slowly.

## Cascade layer

`[ABSENT]` Native `@layer` is not used. Ordering today comes from the import order of `../src/styles/main.scss` (tokens → base → mixins/themes → atoms → molecules → organisms, `.app__container` last). Keep that order; a moved `@use` line can silently change specificity between two blocks sharing a name `[RECOMMANDÉ]`.

## Avoid global styles that are not shared

An atom may be styled once, in its own folder. A utility class used by only one molecule is not an atom — either it becomes one or it stays local to that block (the `custom-food-form__input` case below shows why: duplicating an atom's rule into a molecule reproduces the bug the atom exists to remove).

## Checklist before finishing a style change

- Every declaration is alphabetical inside its block: check with `npx stylelint "src/**/*.scss"` (fix with `npm run lint:css:fix`) `[EXISTANT]`. Do not use `npm run style-check`, which is only `astro check && tsc --noEmit` and never looks at SCSS.
- No hex outside `_variables.scss` / `_themes.scss`.
- No new `!important`, no new id selector.
- Token names instead of literal values; `color-mix()` for translucency rather than `rgba()`.
- A class rename touched template + SCSS + TS + tests together (documented in [Feature development](../workflows/feature-development.md#4-verification)).
