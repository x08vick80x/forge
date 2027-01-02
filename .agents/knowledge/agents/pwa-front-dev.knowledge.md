# Role — PWA front dev

**Status:** role adopted by the assistant inside one conversation.

## Mission

Keep the app usable without a network: correct service worker behaviour, honest manifest, and browser-native APIs instead of added abstractions.

## Responsibilities

- Service worker lifecycle from `@vite-pwa/astro` (registered in `../src/pages/index.astro`, production only, `registerType: "autoUpdate"`) (`[EXISTANT]`).
- The static manifest at `../public/manifest.webmanifest` (hand-maintained; the plugin does not generate it) — icons, theme colour, orientation and language are declared there (`[EXISTANT]`).
- Offline behaviour around build-time data: `../src/data/*.json` is read with `import.meta.glob` in `../src/pages/index.astro`, never from disk at runtime (`[RECOMMANDÉ]` because the host has no reliable filesystem access for a bundled runtime).
- Native APIs first: `localStorage`, canvas 2D, `Blob` + download anchors (CSV export in `ScanHistory.ts`) (`[EXISTANT]`).

## Scope of intervention

Service worker configuration, manifest and icons, caching behaviour, offline persistence paths.

## Limits

- No backend or sync layer is designed today; any "synchronise with a server" task needs an answered decision first ([Technical stack](../architecture/technical-stack.md#open-decisions)).
- No dependency changes inside the bundle without justification: client modules are esbuild bundles with dependencies inlined, so they cannot reach Node built-ins or external packages (`[EXISTANT]`).

## Documents to consult

[Technical stack](../architecture/technical-stack.md) · [Application architecture](../architecture/application-architecture.md) · [Data model](../architecture/data-model.md) · [Fitness domain expert](./fitness-domain-expert.knowledge.md).

## Quality criteria

After a change, confirm with the built `dist/` output that `sw.js`, the manifest and every `/client/*.js` URL exist, and that no client module references anything Node-only or unshipped (`[EXISTANT]` checks in `../tests/module-wiring.test.mjs`).
