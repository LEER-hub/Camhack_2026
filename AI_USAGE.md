# AI usage

CamHack requires every submission to say how AI was used. Keep this file up to date.

## Level 2, "The Long Drop" (28 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Map: drawn by hand by Sachin in Tiled (`map1.tmx`). Claude converted its Collision and Kill layers into the game's ASCII level format, one Tiled tile to one game tile.
- Claude wrote: the spike tiles and death rule, the level 2 hints, the taller-level camera tweak, the `?level=2` shortcut and the level 2 checks in `test/logic.test.js`.
- Claude found the solution route by simulating the game headlessly, then had separate Claude agents review the level for skips, forgiveness, hint accuracy and code regressions. Their findings were fixed before the pull request.
- Humans chose: where the player starts, where the flag goes, to leave the hearts out, the visual style, and the level order.

## Motion editor and level 3, "One Take" (28 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Arya's brief: two modes (play and record; a motion editor that previews the recording, with the edit keys listed top right), edits like a video editor (crop, rotate, mirror, reverse, speed), and a hard level built around them.
- Claude wrote: the tape edits (`TapeOps.rotate`, `TapeOps.crop`, non-destructive edit state), the motion editor screen (TAB), checkpoints, the one-take rule, the level 3 map and hints, and the checks in `test/logic.test.js`.
- Claude designed the level 3 layout by simulating each station headlessly until every edit was needed and the intended route was reliable. Separate Claude agents then reviewed it.
- Claude chose (Arya can overrule): the editor is switched on for level 3 only so levels 1 and 2 keep working as designed; overlay is not included yet.

## Fireballs, missiles, level 4 and the level editor (28 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Arya's brief: a level editor, moving spikes (fireballs), tracking missiles if you take too long, and a cleaner motion editor with duplicate features removed.
- Claude wrote: fireballs (`h` and `v` tiles), the missile timer, level 4 "Hot Pursuit", the in-game level editor (L), and their checks in `test/logic.test.js`.
- Claude removed mirror and the reverse toggle from the motion editor: rotating twice mirrors a straight move, and Q already plays a tape backwards.
- Claude agents reviewed the motion editor branch; their findings were fixed here (the walk-up is no longer part of a one-take recording, earlier checkpoints, clearer hints).
- Claude chose (Arya can overrule): missiles fly through rock, are slower than running and burn out after 9 s; level 4 reuses level 1's chasm.
