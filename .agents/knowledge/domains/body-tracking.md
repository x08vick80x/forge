# Domain — Body tracking

Scope: weight, waist measurement, InBody scans and the deload cycle. Scope excludes training history ([workout](./workout.md)) and food ([nutrition](./nutrition.md)).

## What exists today `[EXISTANT]`

| Piece | Behaviour |
|---|---|
| Metric entry (`MetricForm`) | One date (defaults to today) plus optional weight and waist; both may be empty, but at least one is required. A point is saved with `date`, `weightKg?`, `waistCm?`; empty fields become `null`. |
| Points list | `metrics.points`, appended chronologically, never reordered or deleted from the UI `[ABSENT]` (no delete control today) |
| Evolution chart (`EvolutionChart`) | Canvas 2D, two independent scales — weight in accent, waist in warning colour. Requires at least 2 points, otherwise it draws "Ajoute au moins 2 mesures pour voir la courbe." Weekend bars/dates are not part of this chart; weekend colours live in the nutrition chart only `[RECOMMANDÉ]` to avoid copying that distinction by mistake |
| Scans (`ScanHistory`) | Server-rendered list from the embedded `scans.json`, plus a CSV export (`date;bf_pct;fat_mass_kg`). Scans are read-only at runtime and come from a committed file, not from user input `[EXISTANT]` |
| Deload (`Deload`) | Stores one ISO date in `settings.deloadDate`; shows a countdown against a fixed 56-day cycle (`CYCLE_DAYS`) with a progress bar. Clearing the date removes it from storage `[ABSENT]`: no "end deload" action exists, only setting a new date |

## Invariants to hold `[RECOMMANDÉ]`

- A measurement point is a record, not a current value: charts derive trend by sorting on `date`, so never store "today's weight" in a separate field.
- Weight and waist are independent series; a chart must filter out `null` values rather than treating them as zero (`EvolutionChart.ts` does exactly that).
- The deload countdown is derived from one stored date; the cycle length is code, not data. If both should become configurable, do it together — a half-configurable cycle makes countdown and progress bar disagree.

## Open questions to clarify `[ABSENT]`

| Question | Why it matters |
|---|---|
| Should scans be editable or importable at runtime? | They currently arrive by editing `scans.json`, which means one rebuild per scan; there is no file input in the app. |
| Is a scan tied to a date the user picks, or is the build date enough? | Affects whether `date` on `metrics.scans` is data or provenance. |
| Should metrics be deletable/correctable? | A typo today is permanent unless the JSON is edited. |
| Body composition: only fat percentage and fat mass today — should muscle mass, lean mass or height enter? | `InBodyScan` currently carries `bfPct` and optional `fatMassKg`; adding fields changes both storage and display. |
| When does a deload start relative to the last hard day? | The cycle is fixed at 56 days; nothing connects it to training intensity (`isHardSession`). |

## Related

[Workout](./workout.md) · [data model](../architecture/data-model.md) · visual rules in [preference-front-css](../preferences/preference-front-css.md) (chart colours come from tokens via `canvas.ts#themeColor`).
