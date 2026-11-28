# Out of Sync — integrated game

The original prototype is the primary game at `/`. Its existing movement, recording, reverse playback, level, effects and audio are reused intact. Move with A/D, jump with Space, record with R, replay with E, reverse with Q and restart with T.

The Phaser timeline game remains at `/lab/`, linked from the primary game. It retains two takes, speed/reverse controls, scrubbing and overlap platforms. The old `/prototype/` URL redirects to `/`. No shared interface or dependency changes were needed.

## Run locally

Use Node 22.12+ or Node 24 with npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The sandbox displays its current movement/reset controls and the status of planned mechanics.

```sh
npm run check        # boundaries, tests, typecheck and production build
npm run test:watch   # feature development
npm run build
npm run preview     # inspect the production build
```

## Work in parallel

Read [the game design baseline](GAME_DESIGN.md) for the concept, current scope and agreed mechanic rules.

Start with [AGENTS.md](AGENTS.md) and claim a task through the lead in [TASKS.md](TASKS.md). Recording, playback, overlay detection and ability rules each own separate directories and can proceed using shared contracts and local fixtures. Level work is an additional independent task. Only the integrator changes shared contracts, configuration, dependencies and scene wiring.

| Path | Purpose |
| --- | --- |
| `src/contracts/` | Engine-independent data and module ports. |
| `src/core/` | Shared simulation timing. |
| `src/features/` | Independently owned input, player, level and planned mechanics. |
| `src/game/` | Phaser composition, rendering and lifecycle. |
| `docs/` | Architecture, testing and integration procedures. |

Read [architecture decisions](docs/ARCHITECTURE.md), [testing requirements](docs/TESTING.md), and [integration procedure](docs/INTEGRATION.md) before extending the scaffold. Phaser owns fixed-step physics; clips will contain copied world-space snapshots, and playback will sample those trajectories independently of live physics.

[GitHub Actions](.github/workflows/ci.yml) is configured to run the clean-install/check gate on Node 22 and 24 for pushes and pull requests.

See [parallel worktree assignments](docs/WORKTREES.md) for each agent's branch, owned files, dependencies and server port.
