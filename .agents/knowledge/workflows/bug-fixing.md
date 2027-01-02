# Workflow — Bug fixing

Order matters more than speed here: an unreproduced fix in this codebase can pass every check and still be wrong, because several past bugs looked green in tests while the page rendered nothing `[RECOMMANDÉ]`.

## 1. Reproduce before diagnosing

Write down, in one sentence each:
- What the user sees (exact wording, exact screen).
- Where it happens: which panel (`#panel-programme`, `#panel-nutrition`, `#panel-metrics`) and what action triggers it.
- Whether it survives a hard reload with cache cleared — if yes, it is not stale service-worker state; if no, suspect the worker before code `[RECOMMANDÉ]`.

Then reproduce locally: `npm run preview` (serves `dist/`, so build first) or `npm run dev`. Do not start from theory. If reproduction fails on this host, say so plainly instead of fixing blind `[RECOMMANDÉ]`.

## 2. Triage the symptom against known failure modes

The most common non-obvious failures in this project are structural, not logical `[EXISTANT]`:

| Symptom | First thing to check |
|---|---|
| A tab click does nothing, no console error | The `.app-section` class hook and its `id="panel-…"` (`../src/components/organisms/Tabs/Tabs.ts`) — moving or omitting either hides the panel silently |
| An element exists but stays blank | Its module never ran: check the `<script type="module" src="/client/<Name>.js">` tag and that `init*()` is auto-invoked at the end of the file |
| Feature works locally, fails after deploy | File casing: git records one case, Vercel resolves another (`tests/module-wiring.test.mjs` exists for this) `[EXISTANT]` |
| Values look right but the UI does not update | A write happened without emitting its event (`forge:nutrition-data-changed`, `forge:measure-added`) — separate bundles hold separate storage copies `[EXISTANT]` |
| Data disappeared after an edit to types | The stored JSON no longer matches `TrackerDB`; `loadDb()` swallows parse errors and falls back to defaults instead of failing loudly `[RECOMMANDÉ]` to notice this |

## 3. Localise the fault precisely

Read the code path end to end for that interaction, then narrow with a breakpoint-quality question: which function last wrote, and what value did it hold? Use `console.log` only as a temporary probe and remove it before finishing `[RECOMMANDÉ]`.

Prefer a targeted reproduction test when the bug is in an area with runtime logic: `tests/repro-seance-launch.mjs` was written for exactly this purpose and is kept as a file, not deleted after use `[RECOMMANDÉ]`.

## 4. Fix narrowly, then prove it

- Change the smallest surface that explains the symptom. If you cannot point at one line or one contract, you have not found the bug yet — stop and re-read.
- Never wrap a failure in `try/catch` to make it disappear: catching hides it from tests, review and users. If robustness is wanted, catch *and* assert the expected result afterwards `[EXISTANT]` lesson documented here: a swallowed parse of malformed JSON made "zero rows exported" pass review for an entire test cycle.
- Keep behaviour identical for unrelated paths; note explicitly which panels were not touched so review can trust the diff.

## 5. Regression check — do not skip the visual pass

Run `npm run verify`, then reopen the page and walk through: every tab, the previously broken path, and one neighbouring path that shares state with it (the runner touches journal, overlay and confirm; nutrition writes touch log and chart).

Confirm the bug is gone *and* that nothing else changed visually. A fix that restores a panel but breaks its layout is still a regression `[RECOMMANDÉ]`.

## 6. Record the trap, not just the fix

If the root cause was structural (a missing hook, an unwired module, a duplicated default), add one line to the domain or architecture document that owns it, in the same change. The value of this knowledge base comes from traps that were already crossed once and never again `[RECOMMANDÉ]`.

## Escalation

If fixing requires changing stored data shape, adding a dependency, or choosing between open decisions ([technical stack](../architecture/technical-stack.md#open-decisions)), stop: present the options to the user first. Bug fixes should not silently become architecture changes.
