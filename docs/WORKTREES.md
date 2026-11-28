# Parallel worktree assignments

Current implementation uses four role-based agents in one checkout with exclusive file ownership listed in AGENTS.md. The registered worktrees below remain idle architecture baselines; do not implement there concurrently or assume they include the current uncommitted first-level work.

Four feature roles are assigned for the next development wave. Implementation has not started. The intended layout below branches every feature from the committed `main` scaffold. The integrator creates the worktrees and verifies their paths, branches, baseline commit and clean status before reporting readiness; this assignment table alone is not proof of creation.

| Role / task | Worktree from repository root | Branch | Exclusive files | Dependencies | Dev port |
| --- | --- | --- | --- | --- | --- |
| Agent 1 / F01: recording | `.worktrees/recording` | `feat/recording` | `src/features/recording/**` | `RecordingService`, `MovementClip`, `PlayerSnapshot`; core APIs if needed | 5173 |
| Agent 2 / F02: playback | `.worktrees/playback` | `feat/playback` | `src/features/playback/**` | `PlaybackService`, `PlaybackOptions`, `PlaybackSample`, handwritten clips; core APIs if needed | 5174 |
| Agent 3 / F03: overlay | `.worktrees/overlay` | `feat/overlay` | `src/features/overlay/**` | `OverlayService`, `PlaybackSample`, `OverlaySignal`, handwritten samples; core APIs if needed | 5175 |
| Agent 4 / F04: abilities | `.worktrees/abilities` | `feat/abilities` | `src/features/abilities/**` | `AbilityService`, `OverlaySignal`, `PlayerSnapshot`, `AbilityEffect`, handwritten signals; core APIs if needed | 5176 |

Every listed type comes from `src/contracts/index.ts`. Each role owns its `index.ts`, new implementation files, local `*.test.ts` files and fixtures within the assigned directory. None depends on another feature implementation. Read [TASKS.md](../TASKS.md) and [the architecture](ARCHITECTURE.md) for the frozen initial rule and acceptance criteria; only serialized integration on `main` may revise that product rule.

Overlay uses unfinished samples, rejects duplicate track IDs, groups centers connected within 32px, and emits a deterministic signal for each group of at least two tracks. Abilities turn every intensity-2-or-greater signal into a stable-ID 96×12 platform. Both agents can independently use the shared fixture: `left(100,100)` plus `right(116,100)` → signal `overlay:left+right` at `(108,100)`, intensity 2 → platform at top-left `(60,100)`. The complete ID/position rules are specified in the linked task/architecture documents; no service code has been implemented yet.

The integrator owns `src/contracts/**`, `src/core/**`, `src/game/**`, `src/main.ts`, `src/style.css`, `index.html`, `tests/integration/**`, root configuration, `package.json`, `package-lock.json`, `scripts/**`, `.github/**`, `docs/**`, `AGENTS.md`, `TASKS.md` and the readme. Feature workers propose changes to those files in their handoff. Level, player and input are optional future roles in their own directories; input command work first needs a coordinated contract extension. They have no active worktree assignments in this wave.

## Start inside the assigned checkout

Use Node 22.12+ or Node 24 with npm 10+. For Agent 1, from the repository root:

```sh
cd .worktrees/recording
git branch --show-current
npm ci
npm test -- tests/integration
```

Check that the branch matches the table. Each worktree installs its own `node_modules` and writes its own `dist`; do not link those directories between checkouts. The `.worktrees/` parent is ignored by the main checkout. Re-run `npm ci` when the committed lockfile changes.

After adding owned feature tests, run the targeted suite before the complete gate:

```sh
npm test -- src/features/recording
npm run check
npm run dev -- --port 5173
```

Other roles substitute their feature directory and assigned port. Vite uses strict ports, so four simultaneous dev servers must explicitly use ports 5173, 5174, 5175 and 5176. The targeted feature command requires local tests to exist; the integration suite above verifies the unchanged scaffold before feature work begins.

For simultaneous production previews, build each checkout and run its local Vite executable with ports 4173–4176 respectively, for example `npx --no-install vite preview --host 127.0.0.1 --port 4174 --strictPort` for playback. The root development server ignores `.worktrees/**`, and dependency discovery is restricted to the current checkout's `index.html`.

## Verify and integrate

The integrator verifies setup from the root with `git worktree list --porcelain` and checks each worktree's branch, `HEAD` and status against the committed `main` baseline. Workers remain on their assigned feature branches and report only their owned changes.

Each handoff includes focused test results, `npm run check` results, public API behavior, limitations and proposed scene wiring. The integrator reviews and merges one feature at a time on `main`, runs the full gate after each merge, and makes shared-file changes serially. Recording, playback, overlay and ability implementations can be reviewed independently; their scene integration follows the dependencies in [the integration procedure](INTEGRATION.md).
