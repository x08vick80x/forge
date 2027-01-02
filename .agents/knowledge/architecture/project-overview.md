# Project overview — forge

## What it is

A single-user strength-training and nutrition tracker that works offline. One HTML document, three panels switched by tab, all state in `localStorage` `[EXISTANT]`:

| Panel | Id | Molecules | Runtime module |
|---|---|---|---|
| Programme | `panel-programme` | `ProgrammeSessionCard`, `JournalOverlay`, `SessionRunner`, `RunnerConfirm` | `ProgrammeSection.ts` (one module drives the whole panel) |
| Nutrition | `panel-nutrition` | `NutritionTarget`, `FoodLibrary`, `CustomFoodForm`, `NutritionLog`, `NutritionChart` | one module per molecule |
| Métriques | `panel-metrics` | `Deload`, `MetricForm`, `EvolutionChart`, `ScanHistory` | one module per molecule |

Source of truth for the panels is `../src/pages/index.astro`, which imports the three organisms and passes embedded data to them (`ProgrammeSection sessions={…}`, `Nutrition foods={…}`, `Metrics scans={…}`).

## Who uses it, and what that rules out

Personal use, one device at a time, no accounts `[EXISTANT]`. Consequences accepted in the code:

- No authentication, no session handling, no server round trip (zero `fetch` / `XMLHttpRequest` under `../src`) `[EXISTANT]`.
- Data is local only today: no accounts, no sync, no server-side copy of anything `[EXISTANT]`. The owner has stated a direction for later (`[DIRECTION]`: a login with per-user server storage, once the testing phase ends), but nothing in the code anticipates it — keep the app local-only and offline-capable until then ([technical stack](./technical-stack.md#open-decisions)).
- No analytics, no error reporting, no cookies beyond `localStorage` `[EXISTANT]`: keep it that way unless requested.

**What can leave the device today** — exactly one user-facing export exists: InBody scans as CSV (`ScanHistory.ts`, semicolon-separated, file named `inbody-scans-<date>.csv`). There is **no import path at all**: no file input anywhere in `../src` and no caller for `parseBackup()` `[EXISTANT]`. The JSON backup helpers (`exportBackup`, `downloadBackup`) are defined but unwired, and the header renders only `<Logo />` `[ABSENT]` — see [open decisions](./technical-stack.md#open-decisions).

## Data sources today

| Source | Read by | Modifiable at runtime? |
|---|---|---|
| `localStorage`, key `pwaFitnessTracker.v1` | `../src/utils/storage.ts#getDb` | Yes — everything the user writes lives here `[EXISTANT]` |
| `../src/data/programme.json` | `index.astro` via `import.meta.glob`, passed as props | No — embedded at build, hand-edited `[EXISTANT]` |
| `../src/data/foods.json` | same | No `[EXISTANT]` |
| `../src/data/scans.json` (InBody) | Server-rendered list in `Metrics.astro`; `ScanHistory.ts` reads it from a JSON island on `data-scans` for CSV export | No `[EXISTANT]` |

Editing a committed JSON file is therefore the only current "import" mechanism. There is no ingestion of platform health data, and no runtime file reader at all: `FileReader` appears nowhere in `../src` `[ABSENT]`, see [health integrations](../domains/health-integrations.md).

## Current development sequence

`[DIRECTION]` The owner has stated the order of work: **training first, then nutrition, then metrics**. Until training is finished, do not build nutrition or metrics features; a request touching those panels should be treated as explicit and sequenced after the training work `[DIRECTION]`.

Consequences to respect while the sequence holds `[RECOMMANDÉ]`:
- Changes to `../src/types/db.ts` and `../src/utils/storage.ts` are shared by all three panels: adding a field for one panel touches the contract the others read, so keep them additive and optional rather than breaking `[EXISTANT]` single-key storage.
- Nutrition and metrics will inherit whatever data-shape conventions training settles on (provenance fields, structured targets, editability). Deciding those early in the training pass avoids rework later.

## Constraints that shape every change

1. Offline is normal, not an exception: nothing may require a network `[EXISTANT]`.
2. `localStorage` is the only durable store; it holds everything, including InBody history `[EXISTANT]`. No DB abstraction exists today `[ABSENT]`, and a planned server move will change that — which is why storage writes should stay behind the single `../src/utils/storage.ts` entry point rather than spread through components `[RECOMMANDÉ]`.
3. One page, hash-based tab switching (`#/nutrition`) `[EXISTANT]`: any feature must live inside one of the three panels.
4. Static output: runtime reads are limited to `localStorage`, canvas and DOM APIs; there is no filesystem or Node access in shipped code `[RECOMMANDÉ]` (the bundler plugin forbids Node built-ins).

## Related documents

[Technical stack](./technical-stack.md) · [Application architecture](./application-architecture.md) · [Data model](./data-model.md) · domain rules in `../domains/`.
