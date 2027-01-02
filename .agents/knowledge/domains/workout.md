# Domain — Workout (training session history)

Scope: exercises, sets, weight, effort, rest, and the archive of what was actually performed. Reference data (the catalogue itself) belongs to [programs](./programs.md).

## The distinction this domain rests on `[EXISTANT]`

Two things are never conflated in code or in UI text:

| Concept | Lives where | Runtime state |
|---|---|---|
| *Planned* exercise and its target | `programme.json`, passed as props, read-only at runtime | Immutable during a session |
| *Performed* set | `sessions` in `localStorage`, one entry per exercise key per date | Written by the user |

Consequences that must be respected when changing this area `[RECOMMANDÉ]`:
- Nothing may derive "what the programme asks for" from what was logged, and nothing may derive history from the catalogue.
- An exercise present in the catalogue but never performed has no entry: that is absence of data, not a zero value (`ProgrammeSection.ts#refreshLastCharges` leaves `[data-last]` empty).

## How one session is recorded `[EXISTANT]`

Flow inside `../src/components/organisms/ProgrammeSection/ProgrammeSection.ts`, per exercise in the opened session:

1. Scene `ready`: inputs for weight and reps are pre-filled from the last logged set, with a stall suggestion when relevant (`stallWeight`).
2. One "start set" action records a `SetLog` (`{ weightKg, reps, effort? }`) through `saveExerciseSets`.
3. Rest runs on a `requestAnimationFrame` countdown (never `setTimeout`) using the selected rest duration; `DEFAULT_REST_MS = 60_000`, bounds `10_000`–`300_000`.
4. After `SETS_PER_EXO = 3` logged sets, the scene moves to `done`; at the end of the session it goes to `recap`, and saving writes one entry per exercised key under today's date (`sessionDate()` is always `todayIso()`; there is no date field in the skeleton).

Effort is optional per set: `'facile' | 'normal' | 'dur' | 'echec'` (`SetEffort`, re-exported from `../src/types/training.ts`). `isHardSession` treats a day as hard when any effort is `'dur'` or `'echec'`.

## Progression rule currently implemented `[EXISTANT]`

`stallWeight`: if the max weight of the last up-to-5 logged days for that exercise (excluding today) is unchanged and repeats at least twice, a button offers to push higher. It only reads history; it never writes anything. There is no automatic progression model anywhere — a suggestion must stay a suggestion `[RECOMMANDÉ]`.

## What the archive can and cannot do today `[EXISTANT]`

- One entry per **exercise key** per **date**; there is no session identity, so two exercises on the same day are siblings rather than members of one session. The journal lists days (`archivedDates()`), and opening one shows all entries for that date.
- Deletion of a logged entry happens only through abandonment: closing the runner mid-session offers "keep what was logged" or "discard", and discard removes today's entries for every key this session touched (`state.touchedKeys`). There is no per-set editing UI `[ABSENT]`.
- Displayed names come from the catalogue at render time (`exerciseName`); if an exercise disappears from `programme.json`, old entries fall back to showing its raw key. History therefore survives a catalogue rename only partially, and only by keeping the same `key`.

## Invariants to hold `[RECOMMANDÉ]`

- A change in the programme (rename, reorder, add or remove an exercise) must not rewrite stored history; that is why `key`, not `id` or name, is the join key.
- Weight and reps are logged as entered: no value is silently clamped, rounded or defaulted on write beyond what the native input constraints already prevent.
- Anything read from history for display is computed (counts, max weight) at render time, never persisted alongside it.

## Owner directions recorded this session

`[DIRECTION]`

| Question | Answer | What it constrains |
|---|---|---|
| Can a set be edited or deleted after the fact? | **Yes, but not priority** (`[DIRECTION]`). It is wanted and deliberately deferred. | Editable history changes what `saveExerciseSets` must support (upsert by exercise key + date) and what "discard" means once entries exist without a session id. Do not build the edit UI speculatively; do design the write path so editing later needs no migration. |
| Is `SETS_PER_EXO = 3` global or per exercise? | Not answered | If structured targets land (see [programs](./programs.md)), this constant is exactly what a `sets` field would replace. Leaving it as a global today means the future change touches every runner card at once `[EXISTANT]`. |

Deferred ≠ ignored: when nutrition work starts, re-raise these rather than silently leaving them open.

## Missing business rules — questions for the user `[ABSENT]`

| Question | Why it matters |
|---|---|
| Is `SETS_PER_EXO = 3` a global constant or per exercise? | It is currently global; changing it means every card assumes three sets. |
| Can a set be edited or deleted after the fact? | **Wanted but low priority** (`[DIRECTION]`): the owner wants it, but it must not block training work. See [owner directions](#owner-directions-recorded-this-session). |
| Should one "session" have an identity (id, order of exercises) so partial days can be reconstructed? | Today only date + exercise key exists. Not answered by the owner yet — this is the cheapest way to make in-app programme editing safe later `[RECOMMANDÉ]`. |
| Is RIR (`rir` field in `../src/types/tracker.ts`) meant to become part of a logged set? | The type proposes it but the persistence contract does not carry it; see the "Divergence to resolve" section of [data model](../architecture/data-model.md). |
| Units: kg only, or a unit preference? | Weight is typed `weightKg` throughout. |

## Related

[Programmes](./programs.md) · [body tracking](./body-tracking.md) · persistence contract in [data model](../architecture/data-model.md) · implementation details in [application architecture](../architecture/application-architecture.md).
