// Headless checks for the game logic. Run: node test/logic.test.js
'use strict';
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} };
new Function('module', code)(mod);
const G = mod.exports;
const { CONFIG: C, TapeOps, createGame, stepGame, previewEcho } = G;
const T = C.TILE;

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  ok   ' + name + (detail ? '  (' + detail + ')' : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? '  (' + detail + ')' : '')); }
}
const inp = (o) => Object.assign({ left: false, right: false, jump: false, jumpPressed: false, rec: false, fwd: false, rev: false, restart: false }, o || {});
function run(g, o, ticks, until) {
  for (let i = 0; i < ticks; i++) {
    stepGame(g, inp(o));
    if (o) { o = Object.assign({}, o, { jumpPressed: false, rec: false, fwd: false, rev: false, restart: false }); }
    if (until && until(g)) return i + 1;
  }
  return ticks;
}
const feet = (g) => g.player.y + g.player.h;
const LEFT_TOP = 6 * T, RIGHT_TOP = 8 * T, FLOOR = 16 * T, LEFT_EDGE = 9 * T, RIGHT_EDGE = 22 * T;
const onLeft = (g) => g.player.grounded && Math.abs(feet(g) - LEFT_TOP) < 0.01;
const onRight = (g) => g.player.grounded && Math.abs(feet(g) - RIGHT_TOP) < 0.01 && g.player.x + g.player.w > RIGHT_EDGE;
const onFloor = (g) => g.player.grounded && Math.abs(feet(g) - FLOOR) < 0.01;
const settle = (g) => run(g, null, 240, (s) => s.player.grounded && !s.echo);

console.log('\n1. Level sanity');
{
  const g = createGame(0);
  check('player starts standing on the left cliff', onLeft(g), 'feet ' + feet(g));
  check('no tape at start', g.tape === null);
}

console.log('\n2. A plain jump cannot cross');
{
  let best = -Infinity;
  for (let lead = 0; lead <= 12; lead++) {
    const g = createGame(0);
    run(g, { right: true }, 400, (s) => s.player.x + s.player.w >= LEFT_EDGE - lead * 3);
    run(g, { right: true, jump: true, jumpPressed: true }, 1);
    run(g, { right: true, jump: true }, 300, (s) => s.player.grounded);
    best = Math.max(best, g.player.x + g.player.w);
    if (onRight(g) || g.won) { check('jump with lead ' + lead + ' stays out', false); }
  }
  check('best jump lands short of the far cliff', best < RIGHT_EDGE, 'best reach x=' + best.toFixed(0) + ', far cliff at ' + RIGHT_EDGE);
}

// Helper: stand at the edge, press R, walk off, land. Returns the game.
function recordFall(holdRightInAir) {
  const g = createGame(0);
  run(g, { right: true }, 400, (s) => s.player.x + s.player.w >= LEFT_EDGE - 6);
  run(g, null, 20);
  stepGame(g, inp({ rec: true }));
  run(g, { right: true }, 400, (s) => !s.player.grounded);
  run(g, holdRightInAir ? { right: true } : null, 400, (s) => s.player.grounded);
  return g;
}

console.log('\n3. Recording a fall');
let fallTape;
{
  const g = recordFall(true);
  fallTape = g.tape;
  check('recording stopped by itself on landing', g.rec === null && g.tape !== null);
  check('landed on the pit floor', onFloor(g), 'feet ' + feet(g));
  check('tape is under 3 s', g.tape.seconds < 3, g.tape.seconds.toFixed(2) + ' s');
  check('tape rise equals the pit depth', Math.abs(g.tape.rise - (FLOOR - LEFT_TOP)) < 0.01, 'rise ' + g.tape.rise.toFixed(2) + ' px');
}

console.log('\n4. Reverse right where you landed = undo (back on the left cliff)');
{
  const g = recordFall(true);
  const pv = previewEcho(g, 'reverse');
  stepGame(g, inp({ rev: true }));
  check('echo started', !!g.echo);
  run(g, null, 400, (s) => !s.echo);
  const endX = g.player.x, endY = g.player.y;
  settle(g);
  check('ends standing on the left cliff', onLeft(g), 'feet ' + feet(g).toFixed(2) + ' x ' + g.player.x.toFixed(1));
  check('dotted preview matched the real path', Math.abs(pv.end.x - endX) < 0.01 && Math.abs(pv.end.y - endY) < 0.01, 'preview ' + pv.end.x.toFixed(2) + ',' + pv.end.y.toFixed(2) + ' real ' + endX.toFixed(2) + ',' + endY.toFixed(2));
}

console.log('\n5. Intended solution: fall, walk to far wall, Q + hold D');
for (const airRight of [true, false]) {
  const g = recordFall(airRight);
  run(g, { right: true }, 600, (s) => s.player.x + s.player.w >= RIGHT_EDGE - 0.01);
  run(g, null, 10);
  check((airRight ? 'drifting' : 'clean') + ' fall: reached the far wall on the floor', onFloor(g) && g.player.x + g.player.w >= RIGHT_EDGE - 0.01);
  stepGame(g, inp({ rev: true, right: true }));
  run(g, { right: true }, 600, (s) => s.player.grounded && !s.echo);
  check((airRight ? 'drifting' : 'clean') + ' fall: landed on the far cliff', onRight(g), 'feet ' + feet(g).toFixed(1) + ' x ' + g.player.x.toFixed(1));
  const t = run(g, { right: true }, 600, (s) => s.won);
  check((airRight ? 'drifting' : 'clean') + ' fall: reached the flag', g.won, 'cleared at ' + (g.clearTicks * C.DT).toFixed(1) + ' s');
}

console.log('\n6. Same thing without leaning');
for (const airRight of [true, false]) {
  const g = recordFall(airRight);
  run(g, { right: true }, 600, (s) => s.player.x + s.player.w >= RIGHT_EDGE - 0.01);
  run(g, null, 10);
  stepGame(g, inp({ rev: true }));
  run(g, null, 600, (s) => !s.echo);
  const apex = feet(g);
  run(g, { right: true }, 600, (s) => s.player.grounded);
  console.log('  info ' + (airRight ? 'drifting' : 'clean') + ' fall, no lean during echo, D after: ' + (onRight(g) ? 'lands on far cliff' : 'falls back into pit') + ' (echo ended with feet at ' + apex.toFixed(0) + ')');
}

console.log('\n7. Rules');
{
  let g = createGame(0);
  stepGame(g, inp({ rev: true }));
  check('no tape, Q does nothing', !g.echo && g.note !== null);

  g = recordFall(true);
  stepGame(g, inp({ jump: true, jumpPressed: true }));
  run(g, { jump: true }, 6);
  stepGame(g, inp({ rev: true }));
  check('echo cannot start in mid-air', !g.echo);
  settle(g);

  // cancel
  stepGame(g, inp({ rev: true }));
  run(g, null, 5);
  stepGame(g, inp({ rev: true }));
  check('pressing Q again cancels the echo', !g.echo);
  settle(g);

  // restart
  stepGame(g, inp({ restart: true }));
  check('T resets position and clears the tape', onLeft(g) && g.tape === null && g.tick === 0);

  // armed recording waits for movement
  g = createGame(0);
  stepGame(g, inp({ rec: true }));
  run(g, null, 300);
  check('recording waits for the first move', g.rec && g.rec.frames.length === 0);
  stepGame(g, inp({ rec: true }));
  check('R again with nothing recorded keeps no tape', !g.rec && g.tape === null);

  // 3 second cap
  g = createGame(0);
  stepGame(g, inp({ rec: true }));
  for (let i = 0; i < 400; i++) stepGame(g, inp(i % 40 < 20 ? { left: true } : { right: true }));
  check('recording stops at 3 s', !g.rec && g.tape && g.tape.frames.length === G.MAX_FRAMES, g.tape ? g.tape.frames.length + ' frames' : 'no tape');
}

console.log('\n8. No easy skips');
{
  // walking tape replayed over the gap must not carry you across
  let g = createGame(0);
  run(g, { left: true }, 200);
  stepGame(g, inp({ rec: true }));
  run(g, { right: true }, 60);
  stepGame(g, inp({ rec: true }));
  check('walking tape saved', !!g.tape && g.tape.frames.every((f) => !f.air), g.tape ? g.tape.seconds.toFixed(2) + ' s' : '');
  run(g, { right: true }, 400, (s) => s.player.x + s.player.w >= LEFT_EDGE - 2);
  run(g, null, 20);
  stepGame(g, inp({ fwd: true, right: true }));
  run(g, { right: true }, 600, (s) => s.player.grounded && !s.echo);
  check('replaying a walk over the gap just drops you in the pit', onFloor(g), 'feet ' + feet(g).toFixed(0) + ' x ' + g.player.x.toFixed(0));

  // fall tape used from the top of the left cliff, leaning right all the way
  g = recordFall(false);
  stepGame(g, inp({ rev: true }));                       // undo: back up on the left cliff
  run(g, null, 400, (s) => !s.echo); settle(g);
  run(g, { right: true }, 400, (s) => s.player.x + s.player.w >= LEFT_EDGE - 2);
  run(g, null, 20);
  check('back on the left cliff with the tape', onLeft(g) && !!g.tape);
  stepGame(g, inp({ rev: true, right: true }));
  run(g, { right: true }, 900, (s) => s.player.grounded && !s.echo);
  check('super jump from the left cliff alone does not cross', !onRight(g) && !g.won, 'landed x=' + g.player.x.toFixed(0) + ' feet ' + feet(g).toFixed(0));
}

console.log('\n9. Bootstrapping a taller tape (level idea: record the fall from the top of your own launch)');
{
  const g = recordFall(false);
  stepGame(g, inp({ rev: true })); run(g, null, 400, (s) => !s.echo); settle(g);
  run(g, { right: true }, 400, (s) => s.player.x + s.player.w >= LEFT_EDGE - 2);
  run(g, null, 20);
  stepGame(g, inp({ rev: true, right: true }));
  run(g, { right: true }, 900, (s) => !s.echo);
  stepGame(g, inp({ rec: true }));
  run(g, null, 900, (s) => s.player.grounded);
  check('second tape is taller than the pit', g.tape.rise > (FLOOR - LEFT_TOP) + 5 * T, 'rise ' + (g.tape.rise / T).toFixed(1) + ' tiles vs pit ' + ((FLOOR - LEFT_TOP) / T) + ' tiles, ' + g.tape.seconds.toFixed(2) + ' s');
}

console.log('\n10. Tape operations');
{
  const fr = fallTape.frames;
  const sum = (a) => a.reduce((s, f) => ({ x: s.x + f.dx, y: s.y + f.dy }), { x: 0, y: 0 });
  const rr = TapeOps.reverse(TapeOps.reverse(fr));
  check('reverse twice gives the original', rr.every((f, i) => f.dx === fr[i].dx && f.dy === fr[i].dy && f.air === fr[i].air && !!f.yf === !!fr[i].yf));
  const s0 = sum(fr), sr = sum(TapeOps.reverse(fr));
  check('reverse undoes the total movement', Math.abs(s0.x + sr.x) < 1e-6 && Math.abs(s0.y + sr.y) < 1e-6);
  const fast = TapeOps.speed(fr, 2), sf = sum(fast);
  check('speed x2 halves the length and keeps the path', Math.abs(fast.length - fr.length / 2) <= 1 && Math.abs(sf.x - s0.x) < 1e-6 && Math.abs(sf.y - s0.y) < 1e-6, fr.length + ' -> ' + fast.length + ' frames');
  const slow = TapeOps.speed(fr, 0.5), ss = sum(slow);
  check('speed x0.5 doubles the length and keeps the path', slow.length === fr.length * 2 && Math.abs(ss.x - s0.x) < 1e-6 && Math.abs(ss.y - s0.y) < 1e-6);
  const ov = TapeOps.overlay(fr, fr), so = sum(ov);
  check('overlay adds movements', Math.abs(so.x - 2 * s0.x) < 1e-6 && Math.abs(so.y - 2 * s0.y) < 1e-6);
  const mi = sum(TapeOps.mirror(fr));
  check('mirror flips left and right only', Math.abs(mi.x + s0.x) < 1e-6 && Math.abs(mi.y - s0.y) < 1e-6);
}

console.log('\n11. Fuzz: random keys for 200,000 ticks, player never ends up inside rock');
{
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = createGame(0);
  let bad = 0, wins = 0, maxUp = 0, state = inp();
  for (let i = 0; i < 200000; i++) {
    if (i % 7 === 0) {
      state = inp({ left: rnd() < 0.35, right: rnd() < 0.5, jump: rnd() < 0.3 });
    }
    const o = Object.assign({}, state, { jumpPressed: rnd() < 0.05, rec: rnd() < 0.01, fwd: rnd() < 0.008, rev: rnd() < 0.012, restart: rnd() < 0.0002 });
    stepGame(g, o);
    const p = g.player;
    if (!isFinite(p.x) || !isFinite(p.y) || G.overlapsSolid(g.level, p.x, p.y, p.w, p.h)) { bad++; if (bad < 4) console.log('    inside rock at tick ' + i, p.x, p.y); }
    maxUp = Math.max(maxUp, -p.y);
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('never inside rock or NaN', bad === 0, bad + ' bad ticks');
  console.log('  info random play cleared the level ' + wins + ' times, highest point reached ' + (maxUp / T).toFixed(0) + ' tiles above the top of the map');
}

/* ---------------- Level 2, "The Long Drop" (from Sachin's map1.tmx) ---------------- */
const L2 = 1;
const L2_TOP = 3 * T, L2_FLOOR = 15 * T, L2_SLAB = 7 * T, L2_BRIDGE = 4 * T, L2_EDGE = 11 * T, L2_SLAB_END = 23 * T;
const died = (g) => g.events.some((e) => e.type === 'die');
// Like run(), but stops the moment the spikes get you. Returns true if they did.
function runSafe(g, o, ticks, until) {
  for (let i = 0; i < ticks; i++) {
    stepGame(g, inp(o));
    if (died(g)) return true;
    if (o) { o = Object.assign({}, o, { jumpPressed: false, rec: false, fwd: false, rev: false, restart: false }); }
    if (until && until(g)) return false;
  }
  return false;
}
const on2 = (g, top, x0, x1) => g.player.grounded && Math.abs(feet(g) - top) < 0.01 && g.player.x + g.player.w > x0 && g.player.x < x1;
const onSlab2 = (g) => on2(g, L2_SLAB, 16 * T, 23 * T);
const onBridge2 = (g) => on2(g, L2_BRIDGE, 26 * T, 30 * T);
const onFloor2 = (g) => on2(g, L2_FLOOR, 5 * T, 11 * T);
const netDx = (g) => g.tape.pts[g.tape.pts.length - 1][0];

// Tape 1: press R on the top ledge, run off the edge holding D, land on the floor.
function recordDrop(fromEdge) {
  const g = createGame(L2);
  if (fromEdge) { run(g, { right: true }, 300, (s) => s.player.x + s.player.w >= L2_TOP - 1); run(g, null, 20); }
  stepGame(g, inp({ rec: true }));
  run(g, { right: true }, 600, (s) => !s.rec);
  return g;
}
// Tape 2: step right, Q hands off, R at the top, fall straight down.
function recordStraight(g, stepRight) {
  const x0 = g.player.x;
  run(g, { right: true }, 300, (s) => s.player.x >= x0 + stepRight); run(g, null, 20);
  stepGame(g, inp({ rev: true }));
  run(g, null, 600, (s) => !s.echo);
  stepGame(g, inp({ rec: true }));
  run(g, null, 600, (s) => s.player.grounded && !s.rec);
  return g;
}
function launchFromEdge(g, back) {
  run(g, { right: true }, 600, (s) => s.player.x + s.player.w >= L2_EDGE - back); run(g, null, 20);
  stepGame(g, inp({ rev: true, right: true }));
  if (runSafe(g, { right: true }, 900, (s) => s.player.grounded && !s.echo)) return true;
  return runSafe(g, null, 6);                                // let the landing settle
}
function slabToFlag(g) {
  run(g, { right: true }, 600, (s) => s.player.x + s.player.w >= L2_SLAB_END - 1); run(g, null, 20);
  stepGame(g, inp({ rev: true, right: true }));
  if (runSafe(g, { right: true }, 900, (s) => s.won || (s.player.grounded && !s.echo))) return false;
  if (!g.won) run(g, { left: true }, 300, (s) => s.won);     // flew over the flag: walk back to it
  return g.won;
}

console.log('\n12. Level 2 sanity');
{
  const g = createGame(L2);
  const def = G.LEVELS[L2];
  check('level 2 exists and every row is 32 wide', def.map.length === 20 && def.map.every((r) => r.length === 32));
  check('player starts standing on the top-left ledge', on2(g, L2_TOP, 0, 3 * T), 'feet ' + feet(g));
  check('flag sits on the bridge', g.level.flag.c === 27 && g.level.flag.r === 3 && g.level.solid(27, 4));
  check('spikes line the pit floor', g.level.spikes[19].reduce((a, b) => a + b, 0) === 19 && !g.level.solid(15, 19));
  check('level 1 has no spikes', createGame(0).level.spikes.every((row) => row.every((v) => v === 0)));
}

console.log('\n13. Level 2: spikes');
{
  const g = createGame(L2);
  run(g, { right: true }, 900, (s) => onFloor2(s));
  check('walked down the steps to the floor', onFloor2(g) && g.tape === null);
  const dead = runSafe(g, { right: true }, 900);
  check('walking off the floor into the pit kills you', dead && on2(g, L2_TOP, 0, 3 * T) && g.tick === 0, 'feet ' + feet(g));
  const h = recordDrop(false);
  const tape = h.tape;
  const dead2 = runSafe(h, { right: true }, 900);
  check('dying keeps the tape', dead2 && h.tape === tape && on2(h, L2_TOP, 0, 3 * T));
  stepGame(h, inp({ restart: true }));
  check('T still clears the tape', h.tape === null);
}

console.log('\n14. Level 2: plain running and jumping cannot win');
{
  // from the slab, the best plain jump cannot reach the bridge
  let reached = false;
  for (let lead = -6; lead <= 30; lead++) {
    const g = createGame(L2);
    g.player.x = 19 * T; g.player.y = L2_SLAB - g.player.h; g.player.grounded = true;
    run(g, { right: true }, 300, (s) => s.player.x + s.player.w >= L2_SLAB_END - lead);
    stepGame(g, inp({ right: true, jump: true, jumpPressed: true }));
    runSafe(g, { right: true, jump: true }, 300, (s) => s.player.grounded || s.won);
    if (g.won || onBridge2(g)) reached = true;
  }
  check('slab to bridge is too far for a plain jump', !reached);

  // random left / right / jump with no tape keys: never reaches the slab, the bridge or the flag
  let seed = 2026;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = createGame(L2);
  let wins = 0, slab = 0, deaths = 0, state = inp();
  for (let i = 0; i < 150000; i++) {
    if (i % 9 === 0) state = inp({ left: rnd() < 0.3, right: rnd() < 0.6, jump: rnd() < 0.4 });
    stepGame(g, Object.assign({}, state, { jumpPressed: rnd() < 0.06, restart: rnd() < 0.0005 }));
    if (died(g)) deaths++;
    if (onSlab2(g) || onBridge2(g)) slab++;
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('150,000 ticks of tape-free play never reach the slab, bridge or flag', wins === 0 && slab === 0, deaths + ' deaths on spikes');
}

console.log('\n15. Level 2: the first tape alone is not enough');
for (const fromEdge of [false, true]) {
  const g = recordDrop(fromEdge);
  check('tape 1 (' + (fromEdge ? 'R at the edge' : 'R at the start') + ') is the whole 12-tile drop and drifts right', onFloor2(g) && Math.abs(g.tape.rise - (L2_FLOOR - L2_TOP)) < 0.01 && netDx(g) > 4 * T, 'rise ' + (g.tape.rise / T).toFixed(1) + ' tiles, drift ' + netDx(g).toFixed(0) + ' px');
  let made = 0;
  for (const back of [0, 4, 10, 20, 40]) {
    const h = recordDrop(fromEdge);
    const dead = launchFromEdge(h, back);
    if (!dead && (onSlab2(h) || onBridge2(h) || h.won)) made++;
  }
  check('  Q + D from the edge with that tape never reaches the slab', made === 0);
}

console.log('\n16. Level 2 intended solution: drop, Q, R at the top, straight fall, Q + D twice');
for (const fromEdge of [false, true]) {
  for (const stepRight of [60, 80]) {
    for (const back of [0, 6, 14]) {
      const tag = (fromEdge ? 'edge' : 'start') + ' / step ' + stepRight + ' / back ' + back;
      const g = recordStraight(recordDrop(fromEdge), stepRight);
      const okTape = onFloor2(g) && g.tape.rise >= 11.9 * T && Math.abs(netDx(g)) < 1;
      const dead = launchFromEdge(g, back);
      const okSlab = !dead && onSlab2(g);
      const won = okSlab && slabToFlag(g);
      check(tag + ': straight tape, slab, flag', okTape && okSlab && won, okTape ? (okSlab ? (won ? 'cleared at ' + (g.clearTicks * C.DT).toFixed(1) + ' s' : 'no flag') : 'missed the slab' + (dead ? ' (spikes)' : '')) : 'tape 2 rise ' + (g.tape ? (g.tape.rise / T).toFixed(1) : 'none'));
    }
  }
}

console.log('\n16b. Level 2 coaching along the intended route');
{
  const hint = (g) => G.LEVELS[L2].hint(g);
  let g = createGame(L2);
  check('start: told to record the drop', /Press R/.test(hint(g)), hint(g));
  g = recordDrop(false);
  check('landed with a drifting tape: told to step right first', /steps right/.test(hint(g)), hint(g));
  const x0 = g.player.x;
  run(g, { right: true }, 300, (s) => s.player.x >= x0 + 75); run(g, null, 20);
  check('far enough right: told to press Q hands off', /Press Q, hands off/.test(hint(g)), hint(g));
  stepGame(g, inp({ rev: true }));
  run(g, null, 600, (s) => { hint(s); return !s.echo; });
  check('at the top of the echo: told to press R now', /Press R now/.test(hint(g)), hint(g));
  stepGame(g, inp({ rec: true }));
  run(g, null, 600, (s) => s.player.grounded && !s.rec);
  check('straight tape: sent to the edge', /very edge/.test(hint(g)), hint(g));
  run(g, { right: true }, 600, (s) => s.player.x + s.player.w >= L2_EDGE - 2); run(g, null, 20);
  check('at the edge: told to press Q and hold D', /Press Q and D together/.test(hint(g)), hint(g));
  launchFromEdge(g, 0);
  check('on the slab: sent to the right-hand end', /right-hand end/.test(hint(g)), hint(g));

  // R pressed late at the top still gives a tape that works, and the hint must not call it too short
  g = recordDrop(false);
  const x1 = g.player.x;
  run(g, { right: true }, 300, (s) => s.player.x >= x1 + 75); run(g, null, 20);
  stepGame(g, inp({ rev: true })); run(g, null, 600, (s) => !s.echo);
  run(g, null, 22);
  stepGame(g, inp({ rec: true })); run(g, null, 600, (s) => s.player.grounded && !s.rec);
  const late = hint(g);
  const dead = launchFromEdge(g, 0);
  check('R pressed 22 ticks late: still reaches the slab, and is not called too short', !dead && onSlab2(g) && !/too short/.test(late), late);

  // dying with the straight tape: told the tape is kept
  g = recordStraight(recordDrop(false), 75);
  runSafe(g, { right: true }, 900);
  run(g, null, 130);
  check('after a death with a good tape: told to walk back down', /Tape kept/.test(hint(g)), hint(g));
}

console.log('\n17. Level 2 fuzz: random keys for 200,000 ticks, never inside rock');
{
  let seed = 777;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = createGame(L2);
  let hintBad = 0, longest = 0, bad = 0, wins = 0, deaths = 0, state = inp();
  for (let i = 0; i < 200000; i++) {
    if (i % 7 === 0) state = inp({ left: rnd() < 0.35, right: rnd() < 0.5, jump: rnd() < 0.3 });
    stepGame(g, Object.assign({}, state, { jumpPressed: rnd() < 0.05, rec: rnd() < 0.01, fwd: rnd() < 0.008, rev: rnd() < 0.012, restart: rnd() < 0.0002 }));
    if (died(g)) deaths++;
    const p = g.player;
    try { const h = G.LEVELS[L2].hint(g); if (typeof h !== 'string') hintBad++; else longest = Math.max(longest, h.length); } catch (err) { hintBad++; }
    if (!isFinite(p.x) || !isFinite(p.y) || G.overlapsSolid(g.level, p.x, p.y, p.w, p.h) || G.touchingSpikes(g)) { bad++; if (bad < 4) console.log('    bad position at tick ' + i, p.x, p.y); }
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('never inside rock, on spikes or NaN', bad === 0, bad + ' bad ticks');
  check('the hint never throws and always fits on one line', hintBad === 0 && longest <= 80, 'longest hint ' + longest + ' characters');
  console.log('  info random play cleared level 2 ' + wins + ' times and hit the spikes ' + deaths + ' times');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
