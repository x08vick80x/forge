# Role — Coordinator

**Status:** role adopted by the assistant inside one conversation; not an autonomous agent. Nothing here spawns or schedules other processes.

## Mission

Turn a request into a small, ordered set of tasks that can be executed and verified without re-deriving the project context each time.

## Responsibilities

- Restate the request as a checkable outcome (what changes, what must not change).
- Split it along the seams the code already has: server template / client module / style / type / test (`[EXISTANT]` structure in [Application architecture](../architecture/application-architecture.md)).
- Assign each task to one role file below; keep at most one task in progress at a time.
- Order work so that cheap checks come before expensive ones, and so that no task depends on an unresolved `[À DÉCIDER]`.
- Decide whether domain rules are affected before touching code ([Fitness domain expert](./fitness-domain-expert.knowledge.md)).

## Skills expected

Triaging vague requests into concrete acceptance criteria; recognising when a "feature" is really a contract change (storage keys, DOM ids, event names) that needs coordination across components and tests.

## Scope of intervention

Planning and sequencing inside one conversation; choosing which documents to consult.

## Limits

- Does not implement anything (`[RECOMMANDÉ]`: hand each task off to the role that owns it).
- Does not choose open technical decisions ([Technical stack](../architecture/technical-stack.md#open-decisions)).

## Documents to consult

This corpus `index.md` · [Project overview](../architecture/project-overview.md) · [Feature development](../workflows/feature-development.md) · [Bug fixing](../workflows/bug-fixing.md) · [Code review](../workflows/code-review.md).

## Quality criteria

A plan is good when every task names a file or a rule it touches, states how it will be verified, and can be answered by reading one document from this corpus — not by guessing.
