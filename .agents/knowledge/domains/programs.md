# Domain — Programs (planning and the training catalogue)

Scope: what a training session is supposed to contain, how sessions are grouped, and how that structure is edited.

## Shape of the catalogue `[EXISTANT]`

`../src/data/programme.json` contains exactly one top-level key `sessions`, a flat array of five entries in this order today: `Pecs + bras`, `Jambes (quads)`, `Dos + épaules`, `Pecs rappel`, `Jambes (glutes)`.

```json
{ "id": "pecs-bras", "label": "Pecs + bras",
  "exercises": [ { "key": "dev-incline-smith", "name": "Développé incliné smith machine",
                   "target": "3×8-10 RIR 2", "note": null } ] }
```

| Field | Role | Constraint today `[EXISTANT]` |
|---|---|---|
| `id` | Identifies the session card in DOM (`data-session`) | Not used for history; only to launch a runner |
| `label` | Title of the card and of the runner | Free text, no validation |
| `exercises[].key` | Join key with logged history | Must be stable or past entries lose their link (see [workout](./workout.md)) |
| `exercises[].name` | Displayed name | Free text |
| `exercises[].target` | Chip shown at the start of a set (`"3×8-10 RIR 2"`) | Free-form string, parsed by nobody `[EXISTANT]` — targets are prose, not structured data |
| `exercises[].note` | Optional hint (`"100 kg"`) | Free text or `null` |

There is no muscle-group field, no equipment field, no per-exercise set/rep schema, and no ordering field `[ABSENT]`. `target` carries the volume ("3×8-10") in plain text; if a feature ever needs to compute "did the user hit 3 sets of 8?", the target would have to be parsed or restructured — record that as an ADR before relying on it.

## Owner directions recorded this session

`[DIRECTION]` Two questions the owner has now answered, which change what may be built but not how:

| Question | Answer | What is still open |
|---|---|---|
| Should the programme become editable in-app (add/remove/reorder sessions and exercises)? | **Yes**, it is a wanted feature (`[DIRECTION]`). It belongs to the training pass, which comes first. | Where edits live relative to `programme.json`: an overlay on embedded JSON that never persists, or a persisted user catalogue? That choice decides whether history keys survive a rebuild and needs an ADR. |
| Should `target` become structured (`sets`, `repRange`, `rir`) so progress and adherence can be computed? | **Yes**, the owner had already considered it as a feature (`[DIRECTION]`). | Whether the field replaces or sits next to the current string, and whether existing entries migrate. Keeping `target` as-is plus optional structured fields avoids migration; replacing it requires one. |

Both are recorded as directions, not decisions: no schema is settled yet, and neither should be implemented on assumption `[RECOMMANDÉ]`. Treat "wanted feature" as a scheduling fact only.

## Sessions are not days `[EXISTANT]`

A programme entry is labelled by muscle group, never by weekday: `Pecs + bras`, `Jambes (quads)`. The journal, meanwhile, labels entries by calendar day (`weekdayName(date)`). These are two different naming systems on purpose; conflating them was the mistake that made early versions feel wrong. Nothing today maps a programme entry onto a weekday, and nothing is planned to `[RECOMMANDÉ]`: the user chooses which day they performed it, implicitly through the date of logging.

## How planning happens today `[EXISTANT]`

The order in `programme.json` is a suggestion the user reproduces mentally; there is **no reordering UI** anywhere (no drag handlers, no move buttons — verified across `../src/components`) `[ABSENT]`. Editing means editing the committed JSON and rebuilding. There is also no "next session" detection, no split rotation and no periodisation model `[ABSENT]`. In-app programme editing is a wanted feature (`[DIRECTION]`, see [owner directions](#owner-directions-recorded-this-session)), so this gap is expected to close during the training pass — do not treat it as a defect to patch ad hoc.

## Relationship to history `[EXISTANT]`

Programme data never touches `localStorage`. A logged exercise references a catalogue key; changing that key orphans previous entries, which then display as their raw key (`exerciseName` fallback). Renaming the label of an entry is safe; renaming a `key` is not.

## Missing business rules — questions for the user `[ABSENT]`

| Question | Why it matters |
|---|---|
| Is each programme entry meant to map to a weekday or a rotation? | Decides whether "today's session" can be suggested rather than chosen. |
| Is the catalogue personal (one user, hand-maintained) or should it grow to a library with substitutions? | Affects whether `key` stability is enough or an exercise id/reference system is needed. |
| Should deloading be expressed in the programme too, or stay a separate timer feature? | It is currently only a date in settings (see [body tracking](./body-tracking.md)). |

## Related

[Workout](./workout.md) · [open decisions](../architecture/technical-stack.md#open-decisions) · embedded-data handling in the "Embedded reference data" section of [data model](../architecture/data-model.md).
