# Domain — Health integrations

Status: **this domain is not implemented.** Nothing in the repository reads platform health data today `[EXISTANT]` — verified by absence of `HealthKit`, `Google Fit`, fitness APIs, OAuth scopes and any `fetch` under `../src`. Treat everything below as requirements still to be shaped, not behaviour to respect.

## Shared business rules that apply here first `[RECOMMANDÉ]`

These three rules from the project brief have no code expressing them yet, which is exactly why they must drive the design rather than follow it:

1. **Imported data must be identifiable as such.** There is no provenance field anywhere in `TrackerDB`: a logged food looks identical whether typed by hand or imported; a metric point has no source. Any integration must add a marker (source, original id, import batch) *before* the first import happens, otherwise imported and manual data can never be separated again `[RECOMMANDÉ]`.
2. **An AI estimation must be distinguished from a measurement.** Not applicable yet because there is no AI feature (`[ABSENT]`), but the same provenance mechanism should cover it; see [open decisions](../architecture/technical-stack.md#open-decisions) row 6.
3. **A planned thing is not a performed thing**, and editing future plans must not rewrite history — this applies to imported programmes too: importing must not silently overwrite logged sessions `[RECOMMANDÉ]`.

## Questions that must be answered before any implementation `[ABSENT]`

| Question | Consequence of leaving it open |
|---|---|
| Which platforms will be supported first, and on which OS? | HealthKit needs a native bridge; the web platform has no equivalent API today (no `navigator.health`, no HealthKit/Google Fit REST from a browser without an intermediary) `[RECOMMANDÉ]` to verify rather than assume. |
| Is data pulled (read-only import) or pushed (the app writes back)? | Pushing changes the security model and may require a backend (open decision 1). |
| Import granularity: per exercise, per day, per metric, or per scan? | Determines whether one import can touch several collections at once. |
| What happens on re-import: overwrite, merge by original id, or append? | Without an answer, the first sync duplicates entries and there is no way back. |
| Are imported records read-only for the user? | If yes, they need a distinct visual state; if no, editing them raises "which value is truth?". |
| Should imports be reversible (undo a batch)? | Batch-level provenance makes this cheap only if decided early. |

## Constraints from the current architecture `[EXISTANT]`

- Storage is one `localStorage` key with a version literal `1`; there is no migration mechanism, so any new field on an imported record either stays optional forever or forces a migration plan `[RECOMMANDÉ]`.
- Runtime code cannot read files (`FileReader` is unused; Node built-ins are unavailable to client bundles), so file-based import (CSV/JSON) and platform APIs are two different features with different entry points.
- Offline-first means an integration must degrade gracefully when a platform is unreachable, which today has no error surface at all: `loadDb()` catches silently rather than surfacing a message `[ABSENT]`.

## Suggested reading order for work in this domain

1. [Data model](../architecture/data-model.md) — where provenance would go and what changes the schema.
2. [Open decisions](../architecture/technical-stack.md#open-decisions) — rows 1, 3, 5 and 6 are prerequisites.
3. [Workflows: feature development](../workflows/feature-development.md) — this domain needs an ADR before code.

## Related

[Workout](./workout.md) · [Nutrition](./nutrition.md) · [Body tracking](./body-tracking.md).
