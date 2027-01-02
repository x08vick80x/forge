# Domain — Nutrition

Scope: foods, the daily log, protein targets and the weekly view. Scope excludes body data (see [body tracking](./body-tracking.md)).

## What exists today `[EXISTANT]`

| Piece | Shape | Notes |
|---|---|---|
| Daily log | `nutrition[isoDate] = NutritionItem[]` in `localStorage` | One list per calendar day; no meal grouping `[ABSENT]` |
| Logged item | `{ id, name, calories, protein }` | Protein only. No carbohydrate, fat or micronutrient fields exist `[ABSENT]` |
| Quick foods | `../src/data/foods.json`, an array of 8 items (`Chocapic (bol, 50 g)`, `2 œufs`, `Whey (1 dose)`, …) | Embedded at build; clicking one adds it to today's log and emits `forge:nutrition-data-changed` |
| Custom foods | Form writing the same item shape into today's list | Name + calories + protein, hand-typed each time |
| Target | `settings.proteinTarget` (grams) | Edited in `NutritionTarget.ts`, default `160` in `defaultDb()` |
| Progress | Protein total vs target, bar turns `is-done` at 100 % | Calories are totalled but not compared to any goal `[ABSENT]` |
| Weekly chart | Bars per weekday of the current week from today's list onward | Weekend bars use the violet accent (`isWeekend`) |

## Invariants to hold `[RECOMMANDÉ]`

- An item is written once, on the day it is eaten; there is no editing path, so a wrong entry can only be removed and re-added. Removal is index-based (`data-index`) — do not add sorting that breaks those indices without changing both sides.
- Nutrition writes must emit `forge:nutrition-data-changed` after saving, otherwise the log list and the weekly chart drift apart (both are separate bundles reading separate cached copies).
- Values are numbers typed into inputs: keep native constraints (`min`, `step`) and validate finiteness before writing; do not coerce silently.

## Known inconsistencies worth fixing before building on them `[EXISTANT]`

| Observation | Consequence |
|---|---|
| Item `id` is `Date.now()`, with no guarantee of uniqueness or any consumer that needs it | Collision-prone and unused — decide whether to keep or drop before adding references |
| Protein fallback `160` exists in three places (`defaultDb()` plus the same `> 0 ? … : 160` guard in `NutritionChart.ts` and `NutritionLog.ts`) | A saved target of `0` displays as 160 g while storage still says 0, so two numbers disagree `[RECOMMANDÉ]`: consolidate before changing it |
| Nutrition items carry no provenance (`source`, `imported`, `estimated`) | Rule 3 and rule 4 of the shared business rules cannot be expressed today; see [health integrations](./health-integrations.md) |

## Missing business rules — questions for the user `[ABSENT]`

| Question | Why it matters |
|---|---|
| Should meals exist (breakfast/lunch/dinner) or stay one flat day list? | **Wanted** (`[DIRECTION]`): a meal structure would be good. Shapes the log, the chart and any later import mapping; see [owner directions](#owner-directions-recorded-this-session). |
| Is a target meant to be calories only, protein only, or both with sub-targets? | Only protein is tracked and compared today. Not answered yet. |
| Should foods be user-editable (a personal library) rather than typed each time? | Today "custom" means retyping an item; the quick list is read-only and embedded. Not answered yet. |
| Can quantities be entered, or are items always fixed portions? | Every food in `foods.json` encodes a portion in its name (`150 g cuit`), with no quantity field. |
| | How should imported or estimated entries be marked (source, confidence)? | Deferred by the owner (`[DIRECTION]`): will be worked out when the nutrition tab is actually developed. Until then rule 3 and rule 4 of the shared business rules cannot be expressed in data. |

## Owner directions recorded this session

`[DIRECTION]` Nutrition comes **second** in the agreed sequence (`training → nutrition → metrics`, see [project overview](../architecture/project-overview.md#current-development-sequence)), and provenance handling is explicitly deferred until that tab is developed. What the directions constrain today:

| Direction | Constraint on work done before then |
|---|---|
| Meals (breakfast/lunch/dinner) will likely exist | Do not add sorting or reordering to `NutritionLog` now: removal is index-based (`data-index`), so any layout change breaks the delete path on both sides. If meals are added, they belong in the day list as a grouping, not as a new store. |
| Macronutrients beyond protein are likely wanted | Keep `../src/types/db.ts` additive: `protein` today, carbs/fat later must not break existing saved entries (`{ id, name, calories, protein }`). Optional fields only, no renaming of the current key set `[RECOMMANDÉ]`. |
| Provenance fields (imported vs hand-typed vs AI-estimated) will be decided later | Do not invent a `source`/`estimated` field now. A half-built marker is worse than none: it would silently label real data and make rules 3 and 4 look implemented when they are not `[RECOMMANDÉ]`. |

Re-open these three questions at the start of the nutrition pass rather than carrying them forward unasked.

## Related

[Health integrations](./health-integrations.md) · [preference-front-js](../preferences/preference-front-js.md) (event contract) · storage rules in [data model](../architecture/data-model.md).
