# AI usage

CamHack requires every submission to say how AI was used. Keep this file up to date.

## Level 2, "The Long Drop" (28 Nov 2026)

- Tool: Claude Code (Claude Fable 5.2), directed by Arya.
- Map: drawn by hand by Sachin in Tiled (`map1.tmx`). Claude converted its Collision and Kill layers into the game's ASCII level format, one Tiled tile to one game tile.
- Claude wrote: the spike tiles and death rule, the level 2 hints, the taller-level camera tweak, the `?level=2` shortcut and the level 2 checks in `test/logic.test.js`.
- Claude found the solution route by simulating the game headlessly, then had separate Claude agents review the level for skips, forgiveness, hint accuracy and code regressions. Their findings were fixed before the pull request.
- Humans chose: where the player starts, where the flag goes, to leave the hearts out, the visual style, and the level order.
