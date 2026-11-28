# Echo — game design baseline

## Concept and scope

A desktop keyboard 2D puzzle platformer where the player records physical movement, replays it forward or backward, changes its speed, and layers recordings to create abilities. Phaser 3, TypeScript and Vite provide the browser runtime. This milestone is an architectural skeleton, not a complete game.

Implemented: one placeholder room, player movement/jumping, platforms, world bounds, reset, generated graphics, and explicit planned-feature labels. Recording, ghost playback, overlays, ability effects and puzzle completion are not implemented.

## Intended player loop

1. Explore a room and identify an unreachable route.
2. Record a useful movement trajectory.
3. Replay it as a ghost, adjusting direction and speed.
4. Align multiple ghosts so their paths overlap.
5. Use the resulting ability to traverse the room and reach its future exit.

The first integrated puzzle should demonstrate one traversal made possible by a temporary platform created where two ghosts meet. Exit behavior and a complete puzzle layout are later integration work, not existing sandbox functionality.

## Current controls and presentation

| Action | Current control |
| --- | --- |
| Move | A/D or left/right arrows |
| Jump | Space, W or up arrow |
| Reset sandbox | R or Reset button |

Recording/playback controls will be added through a coordinated input-contract change. No working recording controls are implied by planned status labels. Use simple generated shapes, distinct player/ghost colors and readable feature status; no external assets are required. Touch controls, audio and final art are outside the initial milestone.

## Recording and playback rules

Arcade Physics is the single fixed 60 Hz simulation authority. Capture copied numeric player state after each physics step, including position, velocity, grounded state and facing. A clip contains relative integer ticks from zero through its final tick; a one-frame clip is valid and stationary. Recording a second take replaces the in-progress take.

Ghosts sample recorded trajectories rather than resimulate keyboard input or reverse world physics. Direction and positive finite speed are independent. Rate changes preserve the playback cursor; non-looping tracks hold their endpoint, while looping tracks wrap. Playback positions/velocities interpolate; discrete state and signed velocity follow the exact rules in [the shared contracts](src/contracts/index.ts) and [architecture](docs/ARCHITECTURE.md). Playback speed never changes live-player physics timing.

## Initial overlap and ability rule

Only unfinished ghost samples contribute. Centers within 32 pixels form connections; a connected component of at least two distinct tracks produces an overlap signal. Signals use sorted track IDs, stable encoded IDs, mean center positions and intensity equal to the member count. Duplicate track IDs are invalid.

Each signal with intensity at least two produces a 96×12 platform centered horizontally at the signal position, with its top edge at the signal Y coordinate. Stable IDs let the scene reconcile bodies instead of creating another platform every frame. Effect calculation stays separate from physics mutation. This rule is specified for independent implementation; neither service exists yet.

Shared example: unfinished tracks `left(100,100)` and `right(116,100)` yield signal `overlay:left+right` at `(108,100)`, intensity 2, then platform `platform:overlay:left+right` at top-left `(60,100)`. The precise value contracts are authoritative if implementation details need clarification.

## Reset, feedback and future decisions

The current reset restores the player and simulation tick. Integrated mechanics must also clear takes, ghost tracks, signals and generated effects on room restart. Focus loss clears transient input. Planned features must remain visibly unavailable until their services and controls are integrated and tested.

Recording capacity, number of simultaneous ghosts, ghost collision policy, generated-platform lifetime, persistence, hazards and exit conditions require later design decisions. Do not invent these in a feature branch or extend shared interfaces without integrator coordination. The initial impulse effect type is reserved vocabulary; the first ability task implements the platform rule above.

## Development acceptance

The skeleton must build, expose independent feature factories, enforce module boundaries and document unavailable mechanics honestly. Feature acceptance and integration order are in [TASKS.md](TASKS.md); exclusive agent files and worktrees are in [AGENTS.md](AGENTS.md) and [WORKTREES.md](docs/WORKTREES.md). Tests and browser smoke requirements are in [TESTING.md](docs/TESTING.md).
