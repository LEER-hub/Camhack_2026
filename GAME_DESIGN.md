# Primary game — Out of Sync

The prototype gameplay is now the primary game at `/`, per the integration decision. Its existing engine is reused without changes. A/D move, Space jumps, R records up to three seconds, E replays, Q reverses and T restarts. The first puzzle is solved by recording a fall, walking across the pit and replaying the fall in reverse to climb the far cliff. Recording auto-stops on landing. Tape speed/overlay/mirror operations remain tested engine capabilities, not newly exposed primary-game controls.

The Phaser implementation remains available at `/lab/` with its timeline editor, two ghost tracks, overlap-generated platforms, effects and existing tests. `/prototype/` redirects to the primary game. The two engines retain their established movement semantics; there is no duplicated primary engine or new shared-interface adapter.

The following sections document the retained Echo lab design.

# Echo — game design baseline

## Concept and scope

A desktop keyboard 2D puzzle platformer where the player records physical movement, replays it forward or backward, changes its speed, and layers recordings to create abilities. Phaser 3, TypeScript and Vite provide the browser runtime. The current milestone implements one playable puzzle room; additional levels remain out of scope.

Implemented: first room, player movement/jumping, two recorded takes, forward/reverse playback, speed changes, timeline scrubbing, ghost overlays, generated platforms, gated exit, restart and visual effects. The complete keyboard route to victory still needs manual playthrough verification.

## Intended player loop

1. Explore a room and identify an unreachable route.
2. Record a useful movement trajectory.
3. Replay it as a ghost, adjusting direction and speed.
4. Align multiple ghosts so their paths overlap.
5. Use the resulting ability to traverse the room and reach its future exit.

The first integrated puzzle should demonstrate one traversal made possible by a temporary platform created where two ghosts meet. The first room now has a high exit ledge that requires prior landing on an echo platform.

## Current controls and presentation

| Action | Current control |
| --- | --- |
| Move | A/D or left/right arrows |
| Jump | Space, W or up arrow |
| Reset sandbox | R or Reset button |

The timeline exposes Record/Stop, Play/Pause, Reverse, 0.5×/1×/2× speed, scrubbing and Clear takes through the shared TimelineCommand contract. Use simple generated shapes, distinct player/ghost colors and readable feature status; no external assets are required. Touch controls, audio and final art are outside the initial milestone.

## Recording and playback rules

Arcade Physics is the single fixed 60 Hz simulation authority. Capture copied numeric player state after each physics step, including position, velocity, grounded state and facing. A clip contains relative integer ticks from zero through its final tick; a one-frame clip is valid and stationary. Recording a second take replaces the in-progress take.

Ghosts sample recorded trajectories rather than resimulate keyboard input or reverse world physics. Direction and positive finite speed are independent. Rate changes preserve the playback cursor; non-looping tracks hold their endpoint, while looping tracks wrap. Playback positions/velocities interpolate; discrete state and signed velocity follow the exact rules in [the shared contracts](src/contracts/index.ts) and [architecture](docs/ARCHITECTURE.md). Playback speed never changes live-player physics timing.

## Initial overlap and ability rule

Only unfinished ghost samples contribute. Centers within 32 pixels form connections; a connected component of at least two distinct tracks produces an overlap signal. Signals use sorted track IDs, stable encoded IDs, mean center positions and intensity equal to the member count. Duplicate track IDs are invalid.

Each signal with intensity at least two produces a 96×12 platform centered horizontally at the signal position, with its top edge at the signal Y coordinate. Stable IDs let the scene reconcile bodies instead of creating another platform every frame. Effect calculation stays separate from physics mutation. This rule is implemented in independent pure services and wired into the first room.

Shared example: unfinished tracks `left(100,100)` and `right(116,100)` yield signal `overlay:left+right` at `(108,100)`, intensity 2, then platform `platform:overlay:left+right` at top-left `(60,100)`. The precise value contracts are authoritative if implementation details need clarification.

## Reset, feedback and future decisions

Room restart restores the player and simulation tick and clears takes, ghost tracks, signals and generated effects. Focus loss clears transient input. Planned features must remain visibly unavailable until their services and controls are integrated and tested.

Current limits are two saved takes and 600 physics steps per take. Ghosts are visual trajectories; only generated overlap platforms collide. Platforms persist while a qualifying overlap exists, including paused playback, and disappear when it ends. Persistence and hazards remain future decisions. Do not invent these in a feature branch or extend shared interfaces without integrator coordination. The initial impulse effect type is reserved vocabulary; the first ability task implements the platform rule above.

## Development acceptance

The skeleton must build, expose independent feature factories, enforce module boundaries and document unavailable mechanics honestly. Feature acceptance and integration order are in [TASKS.md](TASKS.md); exclusive agent files and worktrees are in [AGENTS.md](AGENTS.md) and [WORKTREES.md](docs/WORKTREES.md). Tests and browser smoke requirements are in [TESTING.md](docs/TESTING.md).
