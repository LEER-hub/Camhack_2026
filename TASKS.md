# Development tasks

Integration decision: Out of Sync is now the primary game at `/`; its existing implementation/tests are retained. The Phaser milestones below describe the preserved `/lab/` game. Current work is isolated on `integration-gameplay`.

## Current first-level milestone

Implemented and integrated in the shared checkout; older worktrees are idle baseline copies. This wave supersedes the role assignments below.

| Workstream | Exclusive implementation paths | Result |
| --- | --- | --- |
| Physics/motion | `src/features/{player,input,recording,playback}/**` | Recording and playback ready; existing movement reused; 13 focused recording/playback tests |
| Timeline/UI | `src/features/timeline/**`, `src/main.ts`, `src/style.css`, `index.html` | Two takes, record/play/pause, reverse, speed, scrubbing, clear and restart |
| Level/puzzle | `src/features/level/**` | First room, reachable echo step, high exit requiring prior echo-platform landing; three tests |
| Graphics/effects | `src/features/graphics/**` | Ghost silhouettes, trails, overlap glow and victory effects |
| Coordinator | Contracts, game composition, overlay/abilities and integration tests | Fixed-step wiring, generated-platform reconciliation, completion/reset; 25 total tests passing |

Remaining verification: complete a full keyboard playthrough to the exit, verify focus/restart lifecycle in-browser and tune recording usability. Browser rendering and timeline state were observed in Chrome; full victory playthrough is not yet verified.

## Original scaffold task breakdown

The product baseline is [GAME_DESIGN.md](GAME_DESIGN.md); shared interfaces remain authoritative for exact data and timing semantics.

The foundation provides the runnable sandbox, shared contracts, explicit planned feature slots, and verification commands. The tasks below are the next development wave; the complete game is intentionally unfinished.

The integrator maintains this file. F01–F04 are assigned roles for the next wave; feature implementation has not started. For another task, message the lead with the task ID and owned paths; the lead records the claim before work begins. Feature agents keep tests/fixtures in their owned directory and send required wiring changes back to the integrator. See [the worktree assignments and setup](docs/WORKTREES.md).

## Parallel feature wave

These four roles may work concurrently in separate worktrees branched from the committed `main` scaffold. Role assignment does not mean an implementation agent is running. Each owns its feature's `index.ts`, local tests, fixtures and new implementation files. They must not edit contracts, scene wiring, configuration, documentation or one another's files.

| ID | Status / owner | Exclusive paths | Deliverable and acceptance |
| --- | --- | --- | --- |
| F01 | Assigned / Agent 1; not started | `src/features/recording/**` | Implement `createRecordingFeature()` as a ready recording port. Capture copied fixed-tick actor snapshots; finish an immutable clip with tick-zero/final-frame semantics. Cover replacement by a second start, idle capture/stop, reset, single-frame clips and mutation isolation. No keyboard or scene wiring. |
| F02 | Assigned / Agent 2; not started | `src/features/playback/**` | Implement the playback port using hand-authored clip fixtures. Support direction/speed and cursor-preserving `setRate()` changes with the contracted endpoint/loop semantics. Cover interpolation, single-frame clips, fractional speed, reversal at held endpoints, zero-tick advances, validation before mutation and unloaded rate changes. No renderer or recorder import. |
| F03 | Assigned / Agent 3; not started | `src/features/overlay/**` | Implement `createOverlayFeature()` using the frozen 32px connected-component rule below. Cover empty/one/multiple inputs, finished samples, order independence, exact thresholds, duplicate track IDs and repeated evaluation. No ability rules, playback implementation or physics mutation. |
| F04 | Assigned / Agent 4; not started | `src/features/abilities/**` | Implement `createAbilitiesFeature()` using the frozen signal-to-platform rule below. Cover no signals, intensity threshold, multiple signals, stable IDs, repeated resolution, reset and input immutability. Return effect values; do not import overlay code or apply physics effects. |

F01–F04 depend only on the committed shared contracts and core APIs as needed. They use handwritten local fixtures and require no other feature implementation. The initial product rule is fixed below and in [the architecture](docs/ARCHITECTURE.md); only serialized integration on `main` may revise it. If a task cannot fit its current port, report the proposed contract delta before editing shared files.

The first overlay/ability rule is ready for independent implementation:

- Overlay considers samples with `finished: false`; duplicate track IDs throw `RangeError`. Connect centers at Euclidean distance ≤32px. Each connected component with at least two distinct tracks emits one signal: source IDs sorted by default JavaScript string order, ID `overlay:` plus `ids.map(encodeURIComponent).join('+')`, mean center position, and integer intensity equal to the number of tracks.
- Abilities return one 96×12 platform per signal with intensity ≥2: ID `platform:` plus the signal ID and top-left position `{ x: signal.position.x - 48, y: signal.position.y }`. Repeated resolution returns the same effect values; the scene later reconciles by ID.
- Shared handwritten fixture: tracks `left` at `(100,100)` and `right` at `(116,100)` produce `overlay:left+right` at `(108,100)`, intensity 2, then platform `platform:overlay:left+right` at `(60,100)`. Neither task needs another ready service to test this fixture. No service implementation is included in the scaffold.

## Future feature wave

These optional roles are unassigned; no worktrees are reserved for them yet.

| ID | Dependencies | Exclusive paths | Deliverable and acceptance |
| --- | --- | --- | --- |
| F05 | Baseline scaffold | `src/features/level/**` | Strengthen the level data/adaptation seam with validated bounds, spawn and platform fixtures. Keep a minimal sandbox layout and add focused data tests. Hand any scene change to the integrator; no full puzzle campaign. |
| F06 | Baseline scaffold | `src/features/player/**` | Refine player movement and snapshot/reset behavior. Add meaningful movement/collision tests where the engine seam permits, plus browser evidence for jump/landing/reset. Coordinate any port extension first. |
| F07 | Coordinated command contract | `src/features/input/**` | Add recording/playback command mapping after the integrator extends the current movement/reset input contract. Test held versus pressed input, focus loss and disposal. Keep unavailable controls disabled until integration. |

F05/F06 can run beside the parallel wave with additional agents because their paths do not overlap. F07 needs a shared-contract change first. Do not claim a second task until its first handoff is accepted.

## Serialized integration tasks

Only the integrator edits shared paths: `src/contracts/**`, `src/core/**`, `src/game/**`, `src/main.ts`, `src/style.css`, `index.html`, `tests/integration/**`, root configuration/manifests/lockfile, `scripts/**`, `.github/**`, documentation, `AGENTS.md` and this file. Feature handoffs propose exact integration changes; they do not apply them concurrently.

| ID | Dependencies | Paths | Acceptance |
| --- | --- | --- | --- |
| I01 | F01, F07 | `src/game/**`, integration tests, documentation | Wire record start/stop and post-physics capture. Show real recording state; prove input → physics → copied clip flow, reset and scene restart. |
| I02 | F02, I01 | `src/game/**`, integration tests, documentation | Add kinematic ghost rendering and actual direction/speed controls. Verify boundaries, collision policy, lifecycle cleanup and no effect on live-player physics timing. |
| I03 | F03, F04, I02 | `src/game/**`, integration tests, documentation | Connect playback samples → overlap signals → agreed ability effects and a visible result. Test one complete puzzle interaction and deterministic reset. |
| I04 | Integrated mechanics | Root configuration, `scripts/**`, `.github/**`, browser tests | Extend browser automation and CI only for implemented behavior. Verify clean install, production build, no runtime errors and the full smoke checklist. |
| I05 | Any required contract proposal | `src/contracts/**` and all affected consumers, one owner | Document units/invariants and migration, update consumers together, then run the full integration gate. No incompatible partial merge. |

## Definition of done

- Work stays within claimed paths and exposes the existing public entry point.
- Focused edge-case tests pass; `npm run check` passes after integration.
- Planned/ready status is truthful and controls match actual behavior.
- The handoff names files, tests, limitations and requested wiring changes.
- The integrator completes [the integration checklist](docs/INTEGRATION.md) and updates this table serially.
