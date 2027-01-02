# Data model

One canonical shape, persisted under the single key `pwaFitnessTracker.v1`, declared in `../src/types/db.ts` and re-exported by `../src/types/index.ts` `[EXISTANT]`. Version is the literal `1`; no migration mechanism exists `[ABSENT]`.

```ts
type TrackerDB = {
  version: 1;
  sessions: SessionLog;                       // exerciseKey → isoDate → SessionEntry
  nutrition: Record<string, NutritionItem[]>; // isoDate → list for that day
  settings: Settings;
  metrics: { points: MetricPoint[]; scans: InBodyScan[] };
};
```

## Field-by-field `[EXISTANT]`

| Field | Meaning | Notes / caveats |
|---|---|---|
| `sessions` | History keyed **twice**: by exercise key, then by ISO date (`YYYY-MM-DD`, local). One entry per exercise per day. | The outer key is the catalogue `key` in `programme.json`, not a session id — renaming an exercise orphans its history. Two different dates under one key are separate sessions; there is no session identity. |
| `SessionEntry.sets` | Ordered `SetLog[]`: `{ weightKg, reps, effort? }`. | Order equals performed order. `effort` is `'facile' \| 'normal' \| 'dur' \| 'echec'`. |
| `SessionEntry.date` | Optional ISO date on the entry. | Not written by the runner (it always logs under today); present for imported or edited data `[RECOMMANDÉ]` to treat as provenance-ish, but nothing enforces it today. |
| `nutrition[isoDate]` | `NutritionItem[]` of `{ id, name, calories, protein }`. | Protein only — there are no carbohydrate or fat fields anywhere in the model `[ABSENT]`. `id = Date.now()`, so collisions within a millisecond are possible and uniqueness is not guaranteed. |
| `settings.proteinTarget` | Daily protein goal in grams. | Defaults to `160` both in `loadDb()` (`../src/utils/storage.ts`) and as a display fallback in two molecules — consolidate before changing it `[RECOMMANDÉ]`. |
| `settings.deloadDate` | Start date of the current deload cycle, `null` outside a deload. | The cycle length is fixed at 56 days by `CYCLE_DAYS` in `../src/components/molecules/Deload/Deload.ts`; it is not a setting `[EXISTANT]`. |
| `metrics.points` | Chronological `MetricPoint[]`: `{ date, weightKg?, waistCm? }`, either value optional. | Both are nullable independently; a point may carry only a waist measurement. Charts filter on the field they need. |
| `metrics.scans` | InBody scans `{ date, bfPct, fatMassKg? }`. | At runtime these come from the embedded `../src/data/scans.json`, not necessarily from user input `[EXISTANT]`. |

## Embedded reference data `[EXISTANT]`

Not part of `TrackerDB`; they are build-time props.

| File | Shape | Notes |
|---|---|---|
| `programme.json` | `{ sessions: { id, label, exercises: [{ key, name, target?, note? }] }[] }` | The catalogue is the only source of exercise names and targets. Sessions carry no calendar day; order in the file is a suggestion `[EXISTANT]`. |
| `foods.json` | `{ foods: { id, name, calories, protein }[] }` ("quick" library) | Protein-calorie pairs only; hand-edited, never runtime-modified. |
| `scans.json` | InBody-shaped records | Read-only display source for `ScanHistory`. |

## Storage access pattern `[EXISTANT]`

`../src/utils/storage.ts#getDb()` parses once per call and keeps a singleton (`db` cache) plus a pending save; `saveDb(next)` writes JSON, bumps nothing else. Callers should mutate the returned object and call `getDb()`, not rebuild it. A `JSON.parse` failure is caught and replaced by defaults rather than throwing `[EXISTANT]` — so schema damage looks like data loss, not an error message. That is why any change to field names must be paired with a plan for existing users (`../architecture/adr/README.md`).

## Divergence to resolve `[EXISTANT]`

`../src/types/tracker.ts` repeats `SessionLog`, `SetEffort`, `NutritionItem`, `MetricPoint`, `InBodyScan`, `Settings` and `TrackerDB` with slightly different optionality (nullable `waistCm`/`fatMassKg`, an extra `rir?` on sessions, optional `sets`). It is not re-exported by the barrel and has no importer. Do not treat it as a second contract; propose deleting or merging it via an ADR before anything builds on either version `[RECOMMANDÉ]`.

## Related documents

[Project overview](./project-overview.md) · domain semantics in `../domains/workout.md` (sessions vs catalogue), `../domains/nutrition.md`, `../domains/body-tracking.md`.
