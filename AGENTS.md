# Project instructions

Current integration decision: the unchanged Out of Sync prototype engine in root `index.html` is the primary game. Preserve it and `test/logic.test.cjs`. The Phaser timeline game lives at `lab/index.html` and uses the existing `src/` architecture below. `prototype/index.html` is a compatibility redirect. Do not rewrite or combine the engines without a concrete task.

Build a 2D puzzle platformer in Phaser 3, TypeScript and Vite. Its central idea is recording physical movement, reversing or changing its playback speed, and overlaying recordings to produce abilities. The initial milestone is a runnable architectural scaffold with placeholder graphics. Implement later mechanics only through a claimed task.

Read [GAME_DESIGN.md](GAME_DESIGN.md), [TASKS.md](TASKS.md), [the architecture](docs/ARCHITECTURE.md), and [integration procedure](docs/INTEGRATION.md) before changing code. Follow [the testing requirements](docs/TESTING.md).

## Ownership and concurrent work

One agent owns each path at a time. The lead/integrator assigns ownership and serializes changes to shared files. Feature workers report a task claim and completion in their handoff; they do not edit the shared task table themselves.

| Paths | Owner/responsibility |
| --- | --- |
| `src/contracts/**`, `src/core/**` | Integrator: shared contracts and simulation timing |
| `src/game/**`, `src/main.ts`, `src/style.css`, `index.html` | Integrator or one explicitly assigned presentation agent: composition, scene lifecycle and UI |
| `src/features/input/**` | Input agent |
| `src/features/player/**` | Player agent |
| `src/features/level/**` | Level agent |
| `src/features/recording/**` | Recording agent |
| `src/features/playback/**` | Playback agent |
| `src/features/overlay/**` | Overlay agent |
| `src/features/abilities/**` | Ability agent |
| Root configuration, `package.json`, lockfile, `scripts/**`, `.github/**` | Integrator |
| `tests/integration/**` | Integrator: cross-module and lifecycle verification |
| `AGENTS.md`, `GAME_DESIGN.md`, `TASKS.md`, `readme.md`, `docs/**` | Integrator or one explicitly assigned documentation agent |

Tests and fixtures belong inside their feature directory. New cross-feature integration tests need an explicitly assigned owner. Never modify another agent's paths, reformat unrelated files, reset their work, or install a dependency without coordinating with the integrator. Report a required cross-boundary change as a proposal with affected consumers. The integrator makes the shared edit and announces it.

Prefer separate branches/worktrees when available. In a shared checkout, exclusive file ownership is mandatory. Do not run global Git operations, commit, merge, or switch branches on behalf of another agent.

The initial four feature-agent assignments and isolated branch/worktree setup are documented in [docs/WORKTREES.md](docs/WORKTREES.md). Each worktree has its own dependency installation, build output and development-server port. The integrator owns `main`; feature agents commit only their assigned files on their feature branch.

## Module boundaries

- `src/contracts/` contains readonly, serializable data and interfaces. It imports neither Phaser nor feature implementations.
- `src/core/` is engine-independent and may depend on contracts, never game scenes or features.
- Each feature exposes its public factory/types through its own `index.ts`. Feature consumers use that entry point.
- Features may use contracts and core; they do not import sibling feature implementations. Inject dependencies through ports.
- Recording, playback, overlay and ability logic remain free of Phaser, browser globals, timers and wall-clock time. Input/player/level adapters may use Phaser where needed.
- `src/game/` is the composition root and owns Phaser objects, feature wiring, scene event subscriptions and teardown.
- Keep future assets in feature-owned paths or obtain ownership of a shared asset directory. Placeholder visuals use generated geometry; no external assets are required.

Run `npm run check:boundaries` after changing imports. Do not bypass the checker to resolve an architectural conflict; coordinate a contract change instead.

## Simulation and data rules

- Phaser Arcade Physics is the sole physics clock, fixed at 60 Hz. Do not add a second physics accumulator or advance the world independently.
- Sample/latch input before physics and capture actor state after each completed physics step. Render rate must not determine recording sample count.
- Clip frames are copied numeric snapshots at relative integer ticks, starting at zero and including the final tick. Positions use world pixels, positive Y downward; velocities use pixels/second. Player snapshots/spawns use center coordinates; platform definitions/effects use top-left coordinates.
- A recording stores actual movement, not keyboard events. Do not retain live mutable Phaser objects in clips.
- Reverse and speed changes sample a trajectory. Direction is separate from a finite positive speed multiplier. Never use negative world time or change global physics speed to implement clip playback.
- Overlays turn playback samples into neutral overlap signals. The abilities module turns those signals and a player snapshot into explicit effect values. Ability rules must be deterministic and covered by tests; never infer an ability from rendering state.
- Planned modules must visibly report their unavailable status. Do not wire fake controls that appear to record or replay.
- Clean up scene listeners, input state, physics colliders and feature state on shutdown/restart. Clear transient input on focus loss; do not catch up hidden-tab wall-clock time.

## Implementation and handoff

Use strict TypeScript, explicit units, small functions, and type-only imports where appropriate. Avoid `any`, unchecked casts and global mutable singletons. Keep new dependencies and abstractions proportional to the task. Preserve the public contracts unless the integrator has coordinated a change.

Before handing off, run the applicable focused tests and `npm run check`. Report changed files, behavior, test results, limitations, and any required composition-root edit. A feature is ready for integration when its public factory satisfies the shared interface and its tests pass without importing another feature implementation.

## Token efficiency

- Read only files relevant to the assigned task.
- Reuse existing code and interfaces rather than rewriting them.
- Make minimal, targeted changes.
- Keep responses, documentation and inter-agent communication concise.
- Do not output code already written to files.
- Do not repeatedly inspect unchanged files.
- Avoid unnecessary dependencies, abstractions and refactoring.
- Run targeted tests during development and full tests during integration.
- Delegate only genuinely independent tasks.
- Avoid redundant reviews and duplicated work across agents.
- Report only completed work, test results, blockers and necessary decisions.
- Prioritise functional gameplay over exhaustive planning.

## Active first-level implementation ownership

This wave supersedes the earlier four feature-role assignments. All work uses exclusive paths in the shared checkout; existing worktrees remain idle until integration.

| Role | Exclusive files |
| --- | --- |
| Physics and motion recording | `src/features/player/**`, `src/features/input/**`, `src/features/recording/**`, `src/features/playback/**` |
| Timeline editor and UI | `src/features/timeline/**`, `src/main.ts`, `src/style.css`, `index.html` |
| Level and puzzle design | `src/features/level/**` |
| Graphics, animation and effects | `src/features/graphics/**` |
| Coordinator | Contracts, core, game composition, overlay/abilities, configuration, integration tests and documentation |

Workers run focused tests and report proposed wiring; the coordinator runs the full integration gate. Do not implement in the older worktrees concurrently with this wave.
