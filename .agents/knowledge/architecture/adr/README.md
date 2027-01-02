# ADR index

## Why this file exists `[EXISTANT]`

Several structural questions are open (backend, database, sync, charting, AI coaching) and the codebase has grown without recording the ones already taken. This index is the place where a decision becomes explicit: what was decided, why, what it forbids.

## Status `[RECOMMANDÉ]` — nothing here is an ADR yet

No ADR file exists under this directory today `[EXISTANT]`. Until one is written, treat anything in [open decisions](../technical-stack.md#open-decisions) as undecided. When a decision is taken: create `NNN-short-title.md` next to this file, add it to the table below, and mention it from the document that owns the affected fact rather than duplicating its content.

| No. | Title | Status |
|---|---|---|
| — | *(none yet)* | — |

## Format for a new ADR `[RECOMMANDÉ]`

```markdown
# NNN — Short title

- Date: YYYY-MM-DD
- Status: accepted / proposed / deprecated by NNN
- Decision owners: user + who implemented it

## Context
The constraint or problem, with the code location that reveals it.

## Options considered
At most three, each with what it would cost in this repository.

## Decision
One sentence. What is now allowed and what remains forbidden.

## Consequences
Which documents here change, which tests should be added, any migration need for existing `localStorage` data.
```

## Candidate ADRs already visible from the code `[EXISTANT]` — observations, not decisions

| Observation in code | Question it raises |
|---|---|
| Backup helpers exist but no UI calls them; header controls were removed | Is backup/export-import a feature to restore, or intentionally dropped? |
| `nutrition` stores protein only | Should calories carry macro breakdown, and what does the chart mean then? |
| Session history is keyed by exercise key with no session identity | Does a session need an id (to rename, merge or delete), or is per-exercise-per-day enough forever? |
| `types/tracker.ts` duplicates `db.ts` and is unreferenced | Delete it, or adopt it as the richer contract? |
| Charts are hand-rolled Canvas 2D | Keep zero-dependency charts, or introduce a library once a third chart exists? |

Writing an ADR for any of those is recommended before acting on them; the observations above exist only to seed the list and must not be read as settled choices `[RECOMMANDÉ]`.
