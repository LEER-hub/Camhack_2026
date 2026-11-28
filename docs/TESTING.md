# Testing requirements

Use Node 22.12+ or Node 24 and npm. `npm ci` installs the committed dependency versions. The integration gate is `npm run check`.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript checks across source/tests/config. |
| `npm run check:boundaries` | Enforce contracts/core/feature dependency rules. |
| `npm test` | Run the Vitest suite once. |
| `npm run test:prototype` | Run the preserved original prototype suite, including the winning route and collision fuzz checks. |
| `npm run test:watch` | Focused local development feedback. |
| `npm run build` | Typecheck and produce the Vite production bundle. |
| `npm run check` | Boundaries, Vitest, original prototype tests, then build (which includes typecheck). |

[GitHub Actions](../.github/workflows/ci.yml) is configured for pushes and pull requests to run `npm ci` and `npm run check` on Node 22 and 24. Check the workflow run for remote results; configuration alone does not establish that CI has passed.

Tests live beside the owning implementation as `*.test.ts`. Use fixture values and public ports for cross-module expectations. Pure feature tests run in Node and must not load Phaser or require a canvas. Browser-dependent physics/rendering behavior needs browser verification rather than a mock that merely restates implementation.

## Required coverage as features land

| Area | Meaningful cases |
| --- | --- |
| Scaffold timing | Monotonic integer ticks, fixed units, reset/restart semantics; no render-frame recording assumptions. |
| Contracts | Compile-time conformance of factories/ports; serializable representative clips and documented endpoint invariants. |
| Recording | Start/stop/reset state transitions, tick-zero and final snapshot, replacement by a second start, idle capture/stop, independent clips, mutation isolation and copied numeric state; test capacity if introduced. |
| Playback | Endpoints, fractional/multiple speeds, numeric/discrete interpolation, velocity sign/scaling, single-frame/invalid clips, invalid tick deltas, exact loop boundaries, stationary held endpoints and original-clip immutability. Also test cursor-preserving rate changes, `advance(0)`, inward reversal from a held endpoint, invalid-rate validation before mutation, and unloaded rate changes. |
| Overlay | Zero/one/multiple samples, promised order independence, overlap thresholds, track identity, finished-sample policy, stable IDs and no input mutation. |
| Abilities | Empty/multiple signals, player-state conditions, thresholds, impulse/platform values, repeatable resolution, reset and no input mutation. |
| Input/player | Held versus pressed commands, simultaneous directions, jump/landing, focus loss, reset, disposal and absence of stale input after restart. |
| Level | Valid bounds/platform geometry, safe spawn and reset, fixture isolation and predictable collision layout. |
| Integrated mechanics | Input → physics → record → playback → overlay flow; scene restart and teardown; sampled playback does not change live-world timing. |

Only implemented behavior needs tests now. Planned factory placeholders must remain distinguishable from ready services. Do not create tests that assert fake recording or playback success.

## Browser smoke checklist

Run against `npm run dev` for iteration and `npm run preview` after the production build for the final handoff. Use the supported browser tooling when available; record the browser and evidence or state the verification limitation.

1. Load the page with no console errors, failed application requests or missing graphics.
2. Confirm placeholder player, ground/platforms and readable controls/status are visible.
3. Move in both directions, jump, land, and verify world bounds/collisions.
4. Reset repeatedly; the player returns to spawn and transient state clears.
5. Hold movement, change focus, release the key elsewhere, then return; movement must not stay stuck or jump forward through hidden time.
6. Resize the viewport; the game remains usable and instructions/status remain legible.
7. Confirm recording/reverse/speed/overlay are visibly planned and cannot falsely report success.
8. After feature integration, verify its real controls, endpoint behavior, lifecycle cleanup and relevant regression cases above.

## Integration evidence

For each handoff, provide the focused test command/result, `npm run check` result after integration, browser smoke evidence for engine-facing changes, and unresolved limitations. A successful build proves bundling, not gameplay correctness. Do not block pure fixture-driven work on another feature implementation; integrate those seams separately once both modules pass independently.

## Initial scaffold verification — 28 November 2026

The local integration gate passes: six tests across keyboard input, physics-event timing and the actual feature composition factory; strict typecheck; module boundaries; and the Vite production build. A clean `npm ci --offline --no-audit --no-fund` also passed using the populated npm cache. The dev server returned HTTP 200. A subsequent production preview started on port 4173 and served the page, application JavaScript, Phaser JavaScript and CSS with HTTP 200.

Interactive browser verification remains pending: the computer-use browser access host was unavailable, and the native Safari fallback timed out. HTTP checks verify server startup and bundle availability, not execution of the game in a browser. Movement, collision, resize and lifecycle behavior therefore still need the browser smoke checklist above. CI is configured but has not been observed running remotely.


## First-level implementation verification

`npm run check` passes 25 tests, strict typechecking, module boundaries and the production build. Tests cover recording, playback rates/endpoints, puzzle geometry/completion and two-take capture → timeline seek → overlap platform → reset. Chrome rendered the first room and timeline, including a saved take and scrubbed cursor. Native input automation timed out during keyboard testing; a full victory playthrough, resize and lifecycle smoke checks remain pending. No new dependencies were added.


## Primary-game integration validation

On `integration-gameplay`, the unchanged prototype engine runs at `/` and its original assertions run from `test/logic.test.cjs`. All 35 checks pass against source and built HTML, including the winning route. The retained Phaser lab passes all 25 tests. Production routes `/`, `/lab/`, `/prototype/` and assets return HTTP 200. Browser full keyboard completion is still unverified; no new browser claim is made.
