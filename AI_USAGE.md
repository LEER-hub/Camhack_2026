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

## Replayable icicles and level 5, "Cold Snap" (29 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Arya's brief: an ice level; hanging icicles that fall; you can select an icicle and reverse its motion like your own, so its flat side rises and works as a platform; other ice obstacles; sprites the team can use.
- Claude wrote: icicles as solid objects with their own tape (F or a click selects, Q rewinds the fall into a lift, E drops it again), cracked ice that a falling icicle smashes, slippery ice, the ice colour theme and snow, level 5 with its hints, three more level editor tools, and the checks in `test/logic.test.js`.
- Sprites: Claude drew them as SVG inside `index.html` (`ICE_ART`). `node tools/export-sprites.js` saves the same pictures to `assets/ice/`. No image generator was used.
- Claude laid out level 5 by simulating it headlessly, and moved things twice after finding problems: the HUD covered the icicles, and a tape recorded by jumping off an icicle skipped the lift.
- Claude chose (Arya can overrule): icicles only move straight up and down and cannot be edited in the motion editor; a rider squeezed against a ceiling is set back down, not killed; riding an icicle is not recorded onto your own tape.

## Time slider and level 6, "Thaw" (29 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Arya's brief: instead of Q / E on an icicle, picking a thing opens a menu with a time slider and the game pauses; slide back and the icicle rises, too far forward and it melts; an ice block that melts so you can pass; use as many of the time ideas as possible in one hard level where melting the wrong thing gets you stuck.
- Claude wrote: the pause-and-slide time slider (F or a click; A / D slide, Q / E jump to a notch, W next thing), icicles that can stop in mid air, mend the ice they smashed and melt for good, twin icicles on a pulley, meltable ice blocks, basins that fill with meltwater and freeze into a bridge, a snowball that rolls back along its path carrying you, a drip that grows into an icicle, level 6 with its hints, five more sprites, and the checks in `test/logic.test.js`.
- Level 5 now uses the slider for its lift too; its map is unchanged.
- Claude laid out level 6 by simulating it headlessly. The tests sweep run-ups and jump timings to show each room cannot be done without the slider.
- Claude started separate Claude agents to review this branch, but they stalled overnight and never reported, so this branch has had no independent review.
- Claude chose (Arya can overrule): level 6 has no tape of your own (R, Q, E are frozen there), so its puzzles cannot be skipped with a recording; T goes back to the last checkpoint with the level rebuilt, so a melted icicle costs one room; twins never melt; the level editor has no tools for the new things yet.
- Later the same day, at Arya's direction, Claude reworked level 6: a released icicle now wobbles and carries on falling instead of staying in mid air (set down gently it does not break thin ice), the ice block stands in the spike pit, and the snowball, drip and twin-icicle rooms were removed from the level (their code is still in the file, unused by any level).

## Ghost mode and level 7, "Second Sight" (29 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Arya's brief (a design note from the team): R sends out a ghost of your past self while your body waits; the ghost records what happens, such as an icicle falling; R again returns to the present with everything put back but the recording kept; M opens the recordings to pick, crop and reverse them.
- Claude wrote: ghost mode (`ghost: true` levels), the recordings and their trim (M), playing a recording on its icicle forwards (E) and backwards (Q), level 7 with its hints, and the checks in `test/logic.test.js`.
- Claude decided the points the note left open (Arya can overrule): the ghost lasts 10 seconds, cannot be hurt and walks through ice; only falls that finish landing are kept, one recording per icicle; a recording moves the icicle it came from, not you; a move that ends in mid air wobbles and then falls; ghost mode is on for level 7 only, where F and your own tape are off; N mutes on that level because M is taken.
- Not independently reviewed, and not played by hand before publishing.
- After Arya played it, Claude changed ghost mode at his direction: G swaps between you and the ghost and R records while you are the ghost (red frame and REC tag, with the icicle's path drawn as it is recorded); the ghost can die; M shows each recording as a path and a timeline you slide through, with the icicle previewed at that moment, and Q / E set where it starts and ends. Level 7 was rebuilt around that: record the icicle breaking the thin ice, end the recording one tick before the break, and play it so the icicle settles without breaking it.
- Arya also found a shortcut in level 6 (hop onto the ice block in the pit, set off the far icicle and ride it out without melting anything). Claude moved the block to the lip of a wider pit, out of range of that icicle, and added a check for it.
- Final change of the day, at Arya's direction: ghost mode and level 7 were removed again. Level 6 "Thaw" is the main level (levels 1 and 3 are the tutorial). In level 6, R "records" a piece of ice: the game pauses with a red frame, a REC tag and a red outline on the thing, and a slider for its time. Claude added a fourth room that chains everything: melt the block, freeze the pool, let the icicle land on the ice, and wind it back as a lift.
- After Arya played level 6 and got stuck at the thin ice, Claude simplified the controls at his direction: in level 6 R is the only key for the time slider (F does nothing there), the Q / E notch jumps are gone everywhere, and holding A now stops by itself at the moment the ice mends.
- Last changes before submission, at Arya's direction: level 6 has the melt-and-freeze pit once (three rooms), the water is drawn down over the spikes, the on-screen prompt is R, and the time slider is drawn like the level 3 motion editor (a clip strip with one bar per tick and a playhead, and the icicle's path as a dot per tick). It still works as a slider; a full editor for the icicle was left for after the hackathon.
- Then, from a screenshot of the level 3 motion editor Arya sent, Claude made the time slider a full ICE EDITOR screen in the same layout: the cave in a preview monitor, the recording as a strip of bars with a playhead, state chips, and the keys top right. It is still the same slider underneath.
- Last of all, at Arya's direction, the ICE EDITOR crops the icicle's recording at both ends with the level 3 keys: 3 / 4 move the end (the icicle goes to that moment), 1 / 2 move the start (the icicle cannot be wound back past it).
- New look for the ice levels: Arya sent a screenshot of pixel art he liked as a style reference. Claude did not copy or trace it; it drew new SVG sprites by hand in a similar mood (purple riveted blocks, snow caps, glassy ice with a diagonal shine, lilac sky) and removed the W key from the ice editor. No image generator was used.

## Level 7, "Counter Spin": trapdoor, snowball cannon and rotor (29 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Arya's brief: a written level spec from the team (top-hinged trapdoor reversed to escape; a cannon whose reversed snowballs first hit a button that flips a rotor, then carry you over a spike pit under it).
- Claude wrote: the trapdoor, cannon, rideable snowball, button and rotor (they move in real time; Q plays the nearest recording backwards), level 7 with its hints, the drawing, and the checks in `test/logic.test.js`.
- Tuned by an automated sweep of entry timings, as the spec asks: with the rotor against you 0 of 74 timings cross; once flipped 56 of 74 do (76%).
- Claude chose (Arya can overrule): the door and each shot record themselves, so nothing has to be recorded by hand; a snowball pushes and never kills; the trajectory is flat, not ballistic; three blades; a blade moving with you at close to your speed brushes past, otherwise it knocks you off; the cannon holds fire while a ball is returning and for 2.5 s after; a checkpoint sits just past the door.
- Not done from the spec: reversing inside the editor (Q in the game does it), cosmetic extra blades, new sounds. Not played by hand, and not independently reviewed.
