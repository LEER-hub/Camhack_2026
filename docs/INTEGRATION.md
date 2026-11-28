# Integration procedure

## Primary-game integration (`integration-gameplay`)

The prototype is promoted to `/` by moving its existing HTML, leaving its engine script byte-for-byte unchanged. The original logic test moves to `test/logic.test.cjs` without altering assertions. The Phaser page moves to `/lab/`; all Phaser source, contracts and tests are reused unchanged. `/prototype/` becomes a compatibility redirect. Navigation connects the two builds; no gameplay engine is duplicated. Original branch tips and the previous `integration` branch are preserved. No changes are pushed to main.

Validation after each move: 35 primary-game checks and 3 targeted Phaser integration tests pass. The full gate passes all 25 Phaser tests, all 35 primary-game checks, strict typecheck, boundaries and the three-entry production build. The built primary HTML also passes the complete original suite, including both winning solutions and the 200,000-tick fuzz check. `/`, `/lab/`, `/prototype/` and referenced assets serve successfully. Interactive full keyboard playthrough remains unverified because native-input automation was previously unreliable.

The earlier integration result below records the initial side-by-side routing, superseded by this primary-game decision.

## Integration branch result

`integration` starts from `codex-development` commit `630eb6d`. The original prototype from `origin/main` commit `edf5907` is selectively copied to `prototype/index.html`; its test file is copied byte-for-byte to `prototype/test/logic.test.cjs` (extension changed for CommonJS under this ESM project). No source branch is merged, reset or overwritten.

The Phaser game remains at `/`; its header links to the preserved prototype at `/prototype/`. Vite builds both entry points. Their physics/recording semantics remain separate to preserve existing gameplay; no shared interface or dependency changes were needed. Phaser `src/` and `tests/` are unchanged from the saved development branch.

Validation: the focused first-level suite passes 3 tests; the full Phaser suite passes 25; the original prototype suite passes 35, including its complete winning sequence and 200,000-tick collision fuzz check. The same 35 prototype checks pass against the built HTML. `npm run check` includes both suites, typecheck, boundaries and the multi-page production build. Both production routes/assets return HTTP 200; Chrome displays both games and starts the prototype. Full keyboard playthrough verification remains blocked by intermittent native-input automation timeouts; this is not claimed as complete browser end-to-end verification.

One integrator owns shared contracts, the composition root, configuration, dependency changes and this task registry. Feature work proceeds within exclusive directories; [TASKS.md](../TASKS.md) identifies independent work and dependencies.

## Before development

1. Read `AGENTS.md`, the architecture and current shared interfaces.
2. Send the lead a task claim with the exact owned paths. The lead records the assignment serially in `TASKS.md`.
3. Keep feature tests and fixtures in that directory. Use hand-authored contract fixtures when a neighboring service is unfinished.
4. If a port is insufficient, send a proposed type/API change, reason, affected consumers and migration. Continue independent work while the integrator coordinates the shared change.

Separate worktrees/branches are preferred when available. In a shared checkout, do not switch branches, stage another agent's files, or run destructive Git operations. The lead can inspect each directory independently because ownership is exclusive.

## Feature handoff

Send a compact handoff containing:

- Task ID, owned/changed paths and public factory behavior.
- Focused tests run and their results.
- Contract assumptions, lifecycle/reset behavior and limitations.
- Exact composition changes requested, including event ordering and cleanup.
- Any dependency or shared-file proposal; do not edit those files yourself.

A pure feature must be usable through its existing port without importing a sibling implementation. Keep its slot planned until the implementation actually meets the ready contract.

## Integrator sequence

1. Review scope and public-contract compatibility before incorporating a handoff.
2. Integrate shared contract migrations first, updating every consumer together. Run typecheck and boundary checks immediately.
3. Incorporate one feature at a time. Run its focused tests and the full automated gate: `npm run check`.
4. Wire the service through its public `index.ts` in `src/game/`. Keep physics timing authoritative and store post-step copied snapshots.
5. Add an integration test at the public seam; engine-dependent behavior gets browser verification. Do not replace pure unit coverage with a single full-game test.
6. Update status/control labels only when the service is ready, attach cleanup to scene shutdown, and verify reset/focus behavior.
7. Build and run the browser smoke checklist. Record results and known limitations.
8. Update task status and documentation serially, then announce the integrated baseline to other workers.

Merge order follows dependencies: recording, playback, overlap detection and ability rules can be developed independently with fixtures. Recording controls and capture integrate first, then ghost rendering, then the overlay-to-ability chain. Level/player improvements can land independently when they preserve shared ports; future recording/playback command mapping needs a coordinated input-contract extension. Coordinate conflict resolution with the owning agent; never resolve a conflict by silently discarding their behavior.

## Reproducible checks and dependencies

Use `npm ci` on a fresh checkout, then `npm run check`. The integrator alone changes `package.json` and `package-lock.json`, installs dependencies, or changes TypeScript/Vite/test configuration. Feature workers request a dependency with its purpose and alternatives. Commit the matching manifest and lockfile together.

The configured GitHub Actions workflow runs that install/check sequence on Node 22 and 24 for pushes and pull requests. Review its actual remote result before reporting CI success.

Do not commit generated `dist/`, `node_modules/`, local caches, browser captures or environment secrets. A failed gate stays visible in the handoff. If browser tooling is unavailable, state the exact unchecked items instead of describing gameplay as verified.
