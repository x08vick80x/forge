# Forge knowledge base

Navigation layer for agents working on **forge** (`..` of this folder), the offline-first PWA fitness tracker in `../src`.

This corpus does not replace code. Every statement below is marked with a status so that a reader can tell what was verified in the repository, what is recommended, and what is still an open decision. When any document here disagrees with the source tree, **the code wins** — update the owning document in the same change.

## Project in one paragraph

Single-user, offline-first strength-training tracker. One page (`../src/pages/index.astro`) renders three panels at once and shows only one: `programme`, `nutrition`, `metrics`. No backend, no auth, no network calls — all state lives in `localStorage` under the single key `pwaFitnessTracker.v1`. Reference data (`../src/data/programme.json`, `foods.json`, `scans.json`) is embedded at build time and hand-edited.

## Status legend

| Marker | Meaning |
|---|---|
| `[EXISTANT]` | Verified in the current source tree; safe to rely on. |
| `[RECOMMANDÉ]` | Recommended practice, not yet enforced or proven across the codebase. |
| `[À DÉCIDER]` | Open technical decision. No choice has been taken here — do not implement it as if it were made. |
| `[ABSENT]` | Not implemented today; do not assume any related behaviour exists. |
| `[DIRECTION]` | Stated intent by the project owner: a priority or constraint, **not** a design decision. No schema, component or migration follows from it until one is written down (an ADR when it is structural). |

## Reading order by task

| Task | Read first |
|---|---|
| Any task at all | This file, then the role file in [Roles](#roles) that matches the work. |
| Building or editing a feature (component, style, logic) | [Feature development](./workflows/feature-development.md), then the matching file in `./domains/`, then [Application architecture](./architecture/application-architecture.md) and the rest of `./preferences/`. |
| Touching client runtime, bundling, PWA, offline behaviour | [Technical stack](./architecture/technical-stack.md), [pwa-front-dev](./agents/pwa-front-dev.knowledge.md). |
| Anything that changes what a user may do (data shape, business rules) | The matching file in `./domains/` and [Data model](./architecture/data-model.md). |
| Running tests or reviewing a change | [Code review](./workflows/code-review.md), then section 4 of [Feature development](./workflows/feature-development.md). |
| Fixing a bug | [Bug fixing](./workflows/bug-fixing.md). |
| Architecture change or new structural decision | [Architect](./agents/architect.knowledge.md) and [ADR index](./architecture/adr/README.md). |
| Planning what to build next (scope, order of work) | [Project overview](./architecture/project-overview.md#current-development-sequence), then the domain file for the panel being worked on. |

## Roles

Six specialised work profiles. They are **roles the assistant adopts inside one conversation**, not independently running agents: nothing here orchestrates processes, holds credentials or runs in parallel.

| Role | Mission (one line) | File |
|---|---|---|
| Architect | Technical coherence of the codebase and the record of structural decisions. | [architect.knowledge.md](./agents/architect.knowledge.md) |
| Coordinator | Triage a request, split it into tasks, pick roles, sequence the work. | [coordinator.knowledge.md](./agents/coordinator.knowledge.md) |
| Astro front dev | Frontend implementation: Astro templates, SCSS, TypeScript, components. | [astro-front-dev.knowledge.md](./agents/astro-front-dev.knowledge.md) |
| PWA front dev | Service worker, offline behaviour, browser-native APIs, manifest. | [pwa-front-dev.knowledge.md](./agents/pwa-front-dev.knowledge.md) |
| Fitness domain expert | Business correctness of training, nutrition and body data. | [fitness-domain-expert.knowledge.md](./agents/fitness-domain-expert.knowledge.md) |
| QA tester | Tests, accessibility, responsive rendering, regressions, quality gate. | [qa-tester.knowledge.md](./agents/qa-tester.knowledge.md) |

### Documents in this corpus `[EXISTANT]`

Every file below exists. `./preferences/`, `./domains/` and `./workflows/` hold the operational conventions, business rules and procedures respectively.

| File | What it owns |
|---|---|
| [architecture/project-overview.md](./architecture/project-overview.md) | Purpose, non-negotiable constraints, data sources, what can leave a device. |
| [architecture/technical-stack.md](./architecture/technical-stack.md) | Technologies and their responsibilities, scripts that actually work, open decisions. |
| [architecture/application-architecture.md](./architecture/application-architecture.md) | File layout by Atomic Design level, client-module bundling, event contract, links that must not be broken. |
| [architecture/data-model.md](./architecture/data-model.md) | `TrackerDB` field by field, persistence rules, embedded reference data. |
| [architecture/adr/README.md](./architecture/adr/README.md) | How decisions get recorded; none recorded yet. |
| [domains/workout.md](./domains/workout.md) | Sessions, sets, effort, rest, stall detection. |
| [domains/programs.md](./domains/programs.md) | The catalogue, its fields and its constraints. |
| [domains/nutrition.md](./domains/nutrition.md) | Daily log, foods, targets, known inconsistencies. |
| [domains/body-tracking.md](./domains/body-tracking.md) | Measurements, evolution chart, scans, deload cycle. |
| [domains/health-integrations.md](./domains/health-integrations.md) | Not implemented; questions that gate any integration. |
| [workflows/feature-development.md](./workflows/feature-development.md) | Implement a change end to end, including environment setup and the verification gate. |
| [workflows/bug-fixing.md](./workflows/bug-fixing.md) | Reproduce, triage, fix narrowly, prove no regression. |
| [workflows/code-review.md](./workflows/code-review.md) | What the automated checks cannot see. |

## General rules for working here

1. **Verify before assuming.** Never describe a feature, file, dependency or behaviour as existing without having read it in `../src`, `../tests` or `../package.json`.
2. **No application edits while documenting.** Knowledge work touches `.agents/` only; any change to `../src` needs its own explicit request.
3. **Keep each document small and loadable.** One concept per file, links instead of repeats, no prose that could be a table.
4. **Relative links only** between files inside `.agents/knowledge/`; use `..` paths for the repository, never absolute filesystem paths.
5. **English documents**, French only where a real string or identifier is quoted from the UI or code.
6. **No invented decisions.** If something must be decided, mark it `[À DÉCIDER]` in [Architecture / open decisions](./architecture/technical-stack.md#open-decisions) and record it in an ADR once taken ([ADR index](./architecture/adr/README.md)).
7. **Update on structural change.** Renaming a component, adding a client module, changing the storage contract or a domain rule requires updating the owning document in the same commit that changes the code.

## Keeping this corpus current

- Trigger: any commit that adds, renames or deletes a file under `../src/components`, `../src/utils`, `../src/types`, `../src/data` or `../tests`; any change to `../package.json`, `../astro.config.mjs`, `../tsconfig.json` or `../.stylelintrc.json`.
- Method: read the changed code, then edit only the document that owns the fact — do not duplicate the fact into a second file and do not append it as an addendum.
- Proof: run the verification gate described in section 4 of [Feature development](./workflows/feature-development.md), then re-open every relative link you touched before considering the work done.
