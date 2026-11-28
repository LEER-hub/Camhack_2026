# Architecture

This scaffold establishes module seams for a movement-recording puzzle platformer. The sandbox includes Phaser startup, placeholder graphics, player movement and reset. Recording, reverse/speed playback and overlay abilities remain planned extensions.

## Layers and ownership

```text
src/contracts/               Pure shared DTOs and ports
       ↑
src/core/                    Engine-independent simulation timing
       ↑
src/features/
  input/  player/  level/    Runnable sandbox adapters
  recording/                Planned recording service
  playback/                 Planned trajectory playback service
  overlay/                  Planned neutral overlap evaluation
  abilities/                Planned signal-to-effect rules
       ↑
src/game/                    Phaser composition, rendering and lifecycle
src/main.ts                  Browser entry point
```

Arrows mean “may depend on”; features never import one another. Scene composition injects ports and data through each feature's `index.ts`. Pure logic depends on contracts/core, while Phaser adapters live in the engine-facing features or `src/game/`. The boundary checker enforces the source dependency rules.

`AGENTS.md` assigns exclusive paths. Shared contracts, root package/config files, lockfiles and composition belong to one integrator. This avoids several agents editing a shared scene or package file to develop otherwise independent mechanics.

## Simulation authority

Arcade Physics runs at a fixed 60 Hz and owns the only physics clock. Input is sampled and latched before physics. Completed world steps advance an integer simulation clock; authoritative snapshots are taken after physics, once per completed step. Rendering is free to run at a different frequency. Do not introduce a second accumulator or call the world step from an independent timer.

The scaffold does not promise bit-identical physics across machines or resimulate recorded input. It will store the trajectory that actually happened. Playback samples that trajectory kinematically, allowing reverse and speed changes without reversing gravity, collision resolution or the live world.

## Shared contract rules

The source of truth is [`src/contracts/index.ts`](../src/contracts/index.ts). Contract objects contain numeric/string/boolean data and readonly arrays, never Phaser objects, DOM elements, callbacks or class instances in persisted clips. Ports describe behavior; data remains serializable.

| Concept | Contract semantics |
| --- | --- |
| Coordinates | World pixels; origin at the level's top left; positive Y downward. Player snapshots/spawns use centers; platform definitions/effects use top-left corners. |
| Velocity | Pixels per second. |
| Simulation tick | Integer index of a completed 1/60-second step, distinct from render frames. |
| Recording clip | Copied player state at relative ticks `0..durationTicks`, including both endpoints. Tick zero is captured when recording begins. |
| Playback direction | Explicit forward/reverse choice, independent of positive finite speed. |
| Playback sample | A value describing the current sampled pose/state; no physics sprite or recorder dependency. |
| Overlay | Order-independent evaluation of playback samples into neutral overlap signals. |
| Ability | Evaluation of overlap signals and player state into impulse/platform effect values. |
| Feature availability | Planned slots expose why the service is unavailable; only ready slots expose a callable service. |

Clip duration is measured in simulation ticks; elapsed seconds equal ticks divided by the fixed rate. Sampling must handle empty/invalid data defensively and specify single-frame, final-frame and looping behavior. Runtime TypeScript types alone do not validate loaded data; validate any future persistence/import boundary.

The public service APIs establish these initial semantics:

- `RecordingService.start()` captures tick zero and replaces an in-progress take. `capture()` is ignored while idle; `stop()` returns `null` while idle. One frame is a valid zero-duration clip.
- `PlaybackService.load()` rejects invalid clips/options with `RangeError` and samples the initial endpoint. `advance()` rejects negative/nonfinite tick deltas with `RangeError`. `sample()`/`advance()` return `null` before a clip is loaded.
- `PlaybackService.setRate(direction, speed)` validates before mutation, preserves source tick and position, and updates signed velocity. Invalid rates throw `RangeError`; an unloaded valid change is a no-op. Reversing a held endpoint resumes playback when the new direction travels inward.
- `OverlayService.evaluate()` promises stable results regardless of input track order. `AbilityService.resolve()` returns values from the shared impulse/platform vocabulary; scene adapters apply them.
- Each planned factory returns `FeatureSlot<T>` with `status: 'planned'` and a reason. A ready slot exposes its matching service. Callers must narrow on status before using a service.

Playback linearly interpolates recorded positions and velocities. Grounded/facing values come from the lower source frame, with the exact final endpoint using the final frame. Reverse preserves recorded facing. Output velocity is interpolated recorded velocity multiplied by direction sign and speed; finished held endpoints and zero-duration clips emit zero velocity.

With an unchanged rate since load, duration `D > 0` and elapsed playback ticks `e`, forward looping uses source tick `(e × speed) % D`; reverse looping uses `D - ((e × speed) % D)`. These initial-rate loops use `[0, D)` forward and `(0, D]` reverse, including their initial endpoint on an exact wrap. Rate changes preserve the existing cursor; later advances accumulate signed distance from that cursor. `advance(0)` preserves the loaded/current pose. Non-looping tracks clamp and hold at the reached endpoint. A zero-duration clip stays stationary and reports finished even when looping is requested.

Readonly types prevent accidental assignment at compile time; implementations must also copy snapshots and avoid retaining mutable nested references. Version persisted clips before introducing a save format. Storage/networking are outside this scaffold.

## Intended data flow

```text
input port → player adapter → fixed Arcade world step → player snapshot
                                                       ↓
                                                 recording port
                                                       ↓
                                                     clip
                                                       ↓
                                       playback port → sampled ghosts
                                                       ↓
                                              overlay signals
                                                       ↓
                                                ability effects
                                                       ↓
                                         scene applies agreed result
```

The initial build uses only input/player/level and simulation timing. Planned feature factories provide stable integration seams; their presence does not mean mechanics are implemented. The composition root owns future recording/playback controls, collision policy for ghosts, and application of ability results. Feature agents can develop pure services with fixture data in parallel.

## Lifecycle and future decisions

Scene startup creates services and subscriptions. Shutdown destroys owned physics/render objects and detaches listeners. Restart recreates transient state. Focus loss clears held/pressed commands and prevents hidden-tab catch-up. Recording/playback state must have an explicit reset policy before integration.

## Initial overlay and ability policy

To let the overlay and ability agents work independently, the shared signal contract has one agreed initial policy. Exclude finished playback samples, reject duplicate track IDs with `RangeError`, and connect player centers whose Euclidean distance is at most 32 pixels. Each connected component with at least two distinct tracks produces one signal. Sort member IDs using JavaScript string comparison, use their arithmetic mean center as the signal position, and set intensity to the integer member count. The stable signal ID is `'overlay:' + ids.map(encodeURIComponent).join('+')`; sort outputs by ID.

The initial ability rule maps each signal with intensity at least two to a 96×12 platform. Its top-left position is `{ x: signal.position.x - 48, y: signal.position.y }` and its ID is `'platform:' + signal.id`. Return effects sorted by ID. Repeated resolution returns the same values; the composition root will reconcile platform bodies by ID rather than create another platform every frame. Neither service is implemented in this scaffold.

A common fixture for both agents is two unfinished tracks, `left` at `(100, 100)` and `right` at `(116, 100)`. The expected signal is `{ id: 'overlay:left+right', sourceTrackIds: ['left', 'right'], position: { x: 108, y: 100 }, intensity: 2 }`. The expected ability is a platform with ID `platform:overlay:left+right`, top-left `(60, 100)`, width 96 and height 12. Each agent can author this fixture locally without importing the other implementation.

Ghost collision rules, recording capacity and persistence format remain future product decisions. Keep policies in their owning modules/contracts, cover them with fixtures, and coordinate shared changes through the integrator. Do not add an ECS, global event bus, backend, full level system or asset pipeline before a concrete task needs it.
