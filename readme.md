# Movement puzzle platformer

Phaser 3, TypeScript and Vite foundation for our Camhack 2026 game. Players will record physical movements, reverse them, change playback speed and overlay recordings to create abilities.

The first room now includes movement recording, two ghost tracks, reverse/speed controls, timeline scrubbing and overlap-generated platforms leading to a gated exit. Generated visuals and integration checks keep the implementation small.

The integrated build also preserves the original **Out of Sync** prototype at `/prototype/`, linked from the main game. Its original source and 35 logic checks remain intact; run them with `npm run test:prototype`. Both games are included in the production build and `npm run check`.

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
