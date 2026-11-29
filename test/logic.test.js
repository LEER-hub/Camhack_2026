// Headless checks for the game logic. Run: node test/logic.test.cjs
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

/* ---------------- Motion editor and level 3, "One Take" ---------------- */
const L3 = 2;
const edit = (g, action, times) => { let ok = true; for (let i = 0; i < (times || 1); i++) ok = G.editTape(g, action) && ok; return ok; };
const setEdit = (g, e) => { g.tape = G.makeTape(g.tape.raw, Object.assign(G.newEdit(g.tape.raw.length), e)); };
const put = (g, x, feetY) => { const p = g.player; p.x = p.px = x; p.y = p.py = feetY - p.h; p.vx = 0; p.vy = 0; p.grounded = true; };
const on3 = (g, row, x0, x1) => g.player.grounded && Math.abs(feet(g) - row * T) < 0.01 && g.player.x + g.player.w > x0 && g.player.x < x1;
const onStone = (g) => on3(g, 14, 7 * T, 8 * T);
const onUpperRunway = (g) => on3(g, 12, 10 * T, 12 * T);
const onPad = (g) => on3(g, 12, 20 * T, 23 * T);
const onCutSlab = (g) => on3(g, 4, 11 * T, 14 * T);
// The one take: stand at the edge, R, step off, fall down the shaft.
function recordTake(fromSpawn) {
  const g = createGame(L3);
  if (fromSpawn) { stepGame(g, inp({ rec: true })); run(g, { right: true }, 200, (s) => !s.player.grounded); }   // R first, then the walk-up
  else { run(g, { right: true }, 200, (s) => s.player.x + s.player.w >= 2 * T - 1); run(g, null, 20); stepGame(g, inp({ rec: true })); }
  run(g, { right: true }, 12); run(g, null, 300, (s) => !s.rec);
  return g;
}
const fresh = (take) => { const g = createGame(L3); g.tape = take.tape; return g; };

console.log('\n18. Tape edits');
{
  const take = recordTake(), raw = take.tape.raw;
  const sum = (a) => a.reduce((s, f) => ({ x: s.x + f.dx, y: s.y + f.dy }), { x: 0, y: 0 });
  const s0 = sum(raw);
  const r4 = TapeOps.rotate(TapeOps.rotate(TapeOps.rotate(TapeOps.rotate(raw, 1), 1), 1), 1);
  check('four quarter turns give the original movement', r4.every((f, i) => Math.abs(f.dx - raw[i].dx) < 1e-9 && Math.abs(f.dy - raw[i].dy) < 1e-9));
  const r1 = sum(TapeOps.rotate(raw, 1)), r3 = sum(TapeOps.rotate(raw, 3)), r2 = sum(TapeOps.rotate(raw, 2));
  check('one quarter turn makes the fall a dash left, three a dash right, two a rise', r1.x < -10 * T && r3.x > 10 * T && r2.y < -10 * T, 'left ' + (-r1.x / T).toFixed(1) + ', right ' + (r3.x / T).toFixed(1) + ', up ' + (-r2.y / T).toFixed(1) + ' tiles');
  check('a quarter turn puts every frame on rails', TapeOps.rotate(raw, 1).every((f) => f.air));
  check('crop keeps the chosen frames', TapeOps.crop(raw, 4, 10).length === 6 && TapeOps.crop(raw, 4, 10)[0] === raw[4] && TapeOps.crop(raw, 9, 3).length === 0);
  check('an unedited tape plays the take itself', take.tape.frames === raw && !G.isEdited(take.tape));

  const g = fresh(take);
  check('rotate, slower and crop all apply', edit(g, 'rotate') && edit(g, 'slower') && edit(g, 'outLeft', 3) && edit(g, 'inRight', 2) && G.isEdited(g.tape));
  check('mirror and reverse are not editor actions (rotate and Q cover them)', !G.editTape(g, 'mirror') && !G.editTape(g, 'reverse'));
  check('slow motion doubles the length of the cropped clip', g.tape.frames.length === 2 * (raw.length - 6 - 4), g.tape.frames.length + ' frames from ' + raw.length);
  check('edits never touch the take', g.tape.raw === raw && raw.length === take.tape.raw.length);
  check('speed stops at x0.5 and x2', !edit(g, 'slower') && edit(g, 'faster', 2) && !edit(g, 'faster') && g.tape.edit.speed === 2);
  for (let i = 0; i < 60; i++) { G.editTape(g, 'inRight'); G.editTape(g, 'outLeft'); }
  check('crop always leaves a few frames', g.tape.edit.b - g.tape.edit.a >= 4 && g.tape.frames.length >= 1, 'frames ' + g.tape.edit.a + ' to ' + g.tape.edit.b);
  check('reset brings the take back', edit(g, 'reset') && !G.isEdited(g.tape) && sum(g.tape.frames).y === s0.y);
  stepGame(g, inp({ rev: true }));
  check('no editing while an echo plays', !!g.echo && !G.editTape(g, 'rotate'));

  const h = recordFall(true);
  check('levels 1 and 2 have no editor', !G.editTape(h, 'rotate') && !G.isEdited(h.tape) && !G.editTape(recordDrop(false), 'rotate'));
}

console.log('\n19. Level 3 sanity and the one-take rule');
{
  const def = G.LEVELS[L3];
  const g0 = createGame(L3);
  check('level 3 exists, 32 x 18', def.map.length === 18 && def.map.every((r) => r.length === 32));
  check('player starts on the top-left ledge', on3(g0, 3, 0, 2 * T), 'feet ' + feet(g0));
  const g = recordTake();
  check('the take is the whole 11-tile fall and lands at the bottom of the shaft', on3(g, 14, 2 * T, 5 * T) && Math.abs(g.tape.rise - 11 * T) < 0.01, g.tape.raw.length + ' frames');
  const tape = g.tape;
  stepGame(g, inp({ rec: true }));
  check('the walk-up is not part of the take, wherever R was pressed', g.tape.raw.every((f) => f.air) && recordTake(true).tape.raw.length === g.tape.raw.length);
  check('R is refused once a take is saved', !g.rec && g.tape === tape && g.note !== null);
  stepGame(g, inp({ restart: true }));
  stepGame(g, inp({ rec: true }));
  check('after T you may record again', !!g.rec && g.tape === null);
}

console.log('\n20. Level 3 intended solution, with the editor actions a player would press');
for (const [walkTo, fromSpawn] of [[96, false], [104, false], [100, true]]) {
  const g = recordTake(fromSpawn);
  const n = g.tape.raw.length;
  run(g, { right: true }, 200, (s) => s.player.x >= walkTo); run(g, null, 20);
  // 1. rotate the fall into a dash right and crop it short: lands on the single stone
  edit(g, 'rotate', 3); edit(g, 'outLeft', 8);
  stepGame(g, inp({ fwd: true }));
  const dead1 = runSafe(g, null, 300, (s) => s.player.grounded && !s.echo); run(g, null, 10);
  check((fromSpawn ? 'R pressed at the spawn, ' : '') + 'from x=' + walkTo + ': cropped dash lands on the stone', !dead1 && onStone(g), 'kept ' + g.tape.edit.b + ' of ' + n + ' frames, x ' + g.player.x.toFixed(0));
  // 2. plain jump up to the ledge
  stepGame(g, inp({ right: true, jump: true, jumpPressed: true }));
  runSafe(g, { right: true, jump: true }, 200, (s) => s.player.grounded); run(g, null, 20);
  check('  jump from the stone to the ledge', onUpperRunway(g), 'x ' + g.player.x.toFixed(0));
  // 3. undo the crop: the full dash crosses the long gap
  edit(g, 'reset'); edit(g, 'rotate', 3);
  stepGame(g, inp({ fwd: true }));
  const dead3 = runSafe(g, null, 400, (s) => s.player.grounded && !s.echo); run(g, null, 10);
  check('  full dash crosses the long gap', !dead3 && onPad(g) && !!g.checkpoint, 'x ' + g.player.x.toFixed(0));
  // 4. un-rotate, half speed, Q + hold A from the middle of the floor: up and over onto the slab
  edit(g, 'reset'); edit(g, 'slower');
  run(g, { left: true }, 200, (s) => s.player.x <= 640); run(g, null, 20);
  stepGame(g, inp({ rev: true, left: true }));
  const dead4 = runSafe(g, { left: true }, 700, (s) => s.player.grounded && !s.echo); run(g, null, 10);
  check('  slow-motion launch, leaning left, lands on the slab', !dead4 && onCutSlab(g), 'x ' + g.player.x.toFixed(0));
  // 5. rotate into a dash again (still slow), E + hold D: under the ceiling, over the spikes, flag
  edit(g, 'rotate', 3);
  stepGame(g, inp({ fwd: true, right: true }));
  const dead5 = runSafe(g, { right: true }, 900, (s) => s.won);
  check('  last dash reaches the flag', !dead5 && g.won, g.won ? 'cleared at ' + (g.clearTicks * C.DT).toFixed(1) + ' s, ' + g.stats.tapes + ' tape, ' + g.stats.echoes + ' echoes' : 'x ' + g.player.x.toFixed(0) + ' feet ' + feet(g).toFixed(0));
}

console.log('\n21. Level 3: each cut is needed');
{
  const take = recordTake();
  const tryIt = (x, row, e, keys, hold) => {
    const g = fresh(take); put(g, x, row * T); if (e) setEdit(g, e);
    stepGame(g, inp(Object.assign({}, keys, hold)));
    const dead = runSafe(g, hold, 700, (s) => s.won || (s.player.grounded && !s.echo)); if (!dead) runSafe(g, null, 10);
    return { g, dead };
  };
  // the corridor is one tile high: no jumping the first spikes, and the raw take (a fall) goes nowhere
  let crossed = 0;
  for (let x = 62; x <= 130; x += 4) for (const keys of [{ fwd: true }, { rev: true }]) for (const hold of [null, { right: true }, { left: true }]) {
    const r = tryIt(x, 14, null, keys, hold);
    if (!r.dead && r.g.player.x > 5 * T) crossed++;
  }
  for (let lead = 0; lead <= 40; lead += 4) {
    const g = fresh(take); put(g, 148 - lead, 14 * T);
    stepGame(g, inp({ right: true, jump: true, jumpPressed: true }));
    const dead = runSafe(g, { right: true, jump: true }, 200, (s) => s.player.grounded && s.player.x > 5 * T);
    if (!dead && g.player.x > 5 * T) crossed++;
  }
  check('without an edit nothing gets you past the first spikes', crossed === 0);
  // an uncropped dash at normal or double speed always overshoots the stone, whatever you lean
  // (half speed while leaning back the whole way can just make it: two edits and good hands, so it is allowed)
  let cheats = 0;
  for (let x = 62; x <= 130; x += 4) for (const speed of [1, 2]) for (const hold of [null, { right: true }, { left: true }]) {
    const r = tryIt(x, 14, { rot: 3, speed }, { fwd: true }, hold);
    if (!r.dead && r.g.player.x > 5 * T) cheats++;
  }
  check('an uncropped dash at normal or double speed never lands on the stone or beyond', cheats === 0);
  // the dash kept short for the stone is too short for the long gap
  let shortCross = 0;
  for (let x = 284; x <= 356; x += 6) { const r = tryIt(x, 12, { rot: 3, b: take.tape.raw.length - 16 }, { fwd: true }, null); if (!r.dead && onPad(r.g)) shortCross++; }
  check('the cropped dash, hands off at normal speed, cannot cross the long gap', shortCross === 0);
  // at normal or double speed the launch from the chamber floor never reaches the slab
  let fastSlab = 0, slowSlab = 0, spots = 0;
  for (let x = 600; x <= 672; x += 6) {
    for (const e of [{}, { speed: 2 }, { rot: 2 }, { rot: 2, speed: 2 }]) for (const keys of [{ rev: true }, { fwd: true }]) {
      const r = tryIt(x, 12, e, keys, { left: true });
      if (!r.dead && onCutSlab(r.g)) fastSlab++;
    }
    spots++; const r = tryIt(x, 12, { speed: 0.5 }, { rev: true }, { left: true });
    if (!r.dead && onCutSlab(r.g)) slowSlab++;
  }
  check('only slow motion gives enough time to lean onto the slab', fastSlab === 0 && slowSlab >= spots - 2, 'slow works from ' + slowSlab + ' of ' + spots + ' spots on the floor');
  // from the chamber you cannot lean right onto the flag ledge
  let skip = 0;
  for (let x = 630; x <= 672; x += 6) for (const e of [{}, { speed: 0.5 }, { rot: 2 }, { rot: 2, speed: 0.5 }]) for (const keys of [{ rev: true }, { fwd: true }]) {
    const r = tryIt(x, 12, e, keys, { right: true });
    if (r.g.won || (!r.dead && r.g.player.x > 23 * T)) skip++;
  }
  check('no launch from the chamber reaches the flag side', skip === 0);
  // the top of the chamber wall is not a way round the slab: a dash from there hits the lip in front of the flag
  let wallWins = 0, wallLandings = 0;
  for (let x = 600; x <= 616; x += 2) for (const speed of [0.5, 1, 2]) {
    const r = tryIt(x, 12, { speed }, { rev: true }, null);
    if (r.dead || !on3(r.g, 5, 19 * T, 20 * T)) continue;
    wallLandings++;
    for (const hold of [null, { right: true }]) for (const sp of [0.5, 1, 2]) {
      const g = fresh(take); put(g, r.g.player.x, 5 * T); setEdit(g, { rot: 3, speed: sp });
      stepGame(g, inp(Object.assign({ fwd: true }, hold)));
      if (!runSafe(g, hold, 900, (s) => s.won || (s.player.grounded && !s.echo)) && g.won) wallWins++;
    }
  }
  check('a dash from the top of the chamber wall never reaches the flag', wallWins === 0, wallLandings + ' ways onto the wall tried');
  const bad = createGame(L3);
  bad.tape = G.makeTape(take.tape.raw.slice(0, 20)); put(bad, 100, 14 * T);
  check('a take that is not the whole fall is called out', /Press T/.test(G.LEVELS[L3].hint(bad)), G.LEVELS[L3].hint(bad));
  // the last dash works from most of the slab
  let wins = 0, tries = 0;
  for (let x = 314; x <= 416; x += 6) { tries++; const g = fresh(take); put(g, x, 4 * T); setEdit(g, { rot: 3, speed: 0.5 }); stepGame(g, inp({ fwd: true, right: true })); if (!runSafe(g, { right: true }, 900, (s) => s.won) && g.won) wins++; }
  check('the last dash wins from anywhere on the slab', wins === tries, wins + ' of ' + tries);
}

console.log('\n22. Level 3 checkpoints');
{
  const take = recordTake();
  const g = fresh(take); put(g, 640, 12 * T);
  run(g, null, 3);
  check('standing on the chamber floor sets a checkpoint', !!g.checkpoint && g.checkpoint.r === 11);
  stepGame(g, inp({ rev: true, left: true }));              // normal speed: falls on the roof spikes
  const dead = runSafe(g, { left: true }, 700, (s) => s.player.grounded && !s.echo);
  check('dying sends you back to the checkpoint with the take, and the clock keeps running', dead && onPad(g) && g.tape === take.tape && !!g.checkpoint && g.tick > 0, 'x ' + g.player.x.toFixed(0));
  stepGame(g, inp({ restart: true }));
  check('T goes back to the very start with no take', on3(g, 3, 0, 2 * T) && g.tape === null && g.checkpoint === null);
  const h = recordDrop(false);
  runSafe(h, { right: true }, 900);
  check('level 2 has no checkpoints: death still returns to the start', on2(h, L2_TOP, 0, 3 * T) && h.checkpoint === null);
}

console.log('\n23. Level 3 fuzz: random keys and random edits for 200,000 ticks');
{
  let seed = 4242;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const acts = ['rotate', 'faster', 'slower', 'inLeft', 'inRight', 'outLeft', 'outRight', 'reset'];
  const g = createGame(L3);
  let bad = 0, hintBad = 0, longest = 0, wins = 0, deaths = 0, edits = 0, state = inp();
  for (let i = 0; i < 200000; i++) {
    if (i % 7 === 0) state = inp({ left: rnd() < 0.3, right: rnd() < 0.55, jump: rnd() < 0.3 });
    if (rnd() < 0.02 && G.editTape(g, acts[Math.floor(rnd() * acts.length)])) edits++;
    stepGame(g, Object.assign({}, state, { jumpPressed: rnd() < 0.05, rec: rnd() < 0.02, fwd: rnd() < 0.01, rev: rnd() < 0.01, restart: rnd() < 0.0003 }));
    if (died(g)) deaths++;
    const p = g.player;
    try { const h = G.LEVELS[L3].hint(g); if (typeof h !== 'string') hintBad++; else longest = Math.max(longest, h.length); } catch (err) { hintBad++; }
    if (!isFinite(p.x) || !isFinite(p.y) || G.overlapsSolid(g.level, p.x, p.y, p.w, p.h) || G.touchingSpikes(g)) { bad++; if (bad < 4) console.log('    bad position at tick ' + i, p.x, p.y); }
    if (g.tape && (!g.tape.frames.length || g.tape.frames.some((f) => !isFinite(f.dx) || !isFinite(f.dy)))) bad++;
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('never inside rock, on spikes, NaN or an empty tape', bad === 0, bad + ' bad ticks, ' + edits + ' edits applied');
  check('the hint never throws and always fits on one line', hintBad === 0 && longest <= 80, 'longest hint ' + longest + ' characters');
  console.log('  info random play cleared level 3 ' + wins + ' times and hit the spikes ' + deaths + ' times');
}

/* ---------------- Fireballs, missiles, level 4 "Hot Pursuit", custom levels ---------------- */
const L4 = 3;
const diedBy = (g) => { const e = g.events.find((ev) => ev.type === 'die'); return e ? e.by : ''; };

console.log('\n24. Fireballs');
{
  const def = { name: 'test', map: [
    '..........',
    '.P......F.',
    '####..####',
    '#.h......#',
    '#...v....#',
    '#........#',
    '##########',
  ] };
  const g = createGame(def);
  check('a level given as a definition loads as a custom level', g.levelIndex === -1 && g.level.name === 'test' && g.fireballs.length === 2);
  const h = g.fireballs[0], v = g.fireballs[1];
  let minX = h.x, maxX = h.x, minY = v.y, maxY = v.y, turnsH = 0, turnsV = 0, lastVx = h.vx, lastVy = v.vy;
  for (let i = 0; i < 1500; i++) {
    stepGame(g, inp());
    const a = g.fireballs[0], b = g.fireballs[1];
    minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x); minY = Math.min(minY, b.y); maxY = Math.max(maxY, b.y);
    if (a.vx !== lastVx) { turnsH++; lastVx = a.vx; } if (b.vy !== lastVy) { turnsV++; lastVy = b.vy; }
  }
  const R = G.FIRE_R;
  check('the sideways fireball patrols between the walls and never enters rock', turnsH >= 4 && minX >= 1 * T + R - 3 && maxX <= 9 * T - R + 3 && Math.abs(g.fireballs[0].y - 3.5 * T) < 1e-9, 'x ' + minX.toFixed(0) + ' to ' + maxX.toFixed(0));
  check('the up-and-down fireball turns at rock, and at the top of the map', turnsV >= 4 && minY >= R - 3 && maxY <= 6 * T - R + 3, 'y ' + minY.toFixed(0) + ' to ' + maxY.toFixed(0));
  // drop the player into the room: sooner or later a fireball gets them
  const k = createGame(def);
  k.player.x = 4 * T + 6; k.player.y = 4 * T;
  let by = '';
  for (let i = 0; i < 2000 && !by; i++) { stepGame(k, inp()); by = diedBy(k); }
  check('touching a fireball sends you back to the start', by === 'Burnt' && k.tick === 0 && Math.abs(k.player.x - k.level.spawn.x) < 1e-9, by || 'survived');
  check('fireballs go back to where they started when you die', Math.abs(k.fireballs[0].x - 2.5 * T) < 1e-9 && Math.abs(k.fireballs[1].y - 4.5 * T) < 1e-9);
  check('levels 1 to 3 have no fireballs and no missiles', [0, 1, 2].every((i) => { const q = createGame(i); return q.fireballs.length === 0 && G.missileCountdown(q) === null; }));
}

console.log('\n25. Missiles');
{
  const g = createGame(L4);
  check('level 4 starts a 25 s countdown', G.missileCountdown(g) === 25 && g.missiles.length === 0);
  let firstAt = -1, by = '', t = 0;
  for (; t < 60 * 60 && !by; t++) {
    stepGame(g, inp());
    if (firstAt < 0 && g.missiles.length) firstAt = t + 1;
    by = diedBy(g);
  }
  check('no missile before the countdown ends, the first exactly when it does', firstAt === 25 * 60, 'first missile at ' + (firstAt / 60).toFixed(2) + ' s');
  check('standing still, the missile finds you', by === 'Missile', by + ' at ' + (t / 60).toFixed(1) + ' s');
  check('dying clears the missiles and restarts the countdown', g.missiles.length === 0 && g.tick === 0 && G.missileCountdown(g) === 25);
  // a missile burns out, and a new one keeps coming every 4 s
  const k = createGame(L4);
  let most = 0, launches = 0;
  for (let i = 0; i < 60 * 60; i++) {
    const dir = Math.floor(i / 50) % 2 ? { left: true } : { right: true };    // pace the ledge
    stepGame(k, inp(i > 24 * 60 ? dir : {}));
    if (k.events.some((e) => e.type === 'missile')) launches++;
    if (diedBy(k)) break;
    most = Math.max(most, k.missiles.length);
  }
  check('missiles launch one after another and burn out', launches >= 2 && most <= 3, launches + ' launched, at most ' + most + ' in the air');
  // missiles are slower than running
  const M = G.LEVELS[L4].missiles;
  check('a missile is slower than a running player', (M.speed || 130) < C.RUN_SPEED);
}

console.log('\n26. Level 4 "Hot Pursuit"');
// Plays level 4 the intended way: record the fall, cross the pit jumping the floor fireball, Q + D at the far wall.
function playL4(w1, w2) {
  const g = createGame(L4);
  let dead = false;
  const go = (o, n, until) => { for (let i = 0; i < n && !dead; i++) { stepGame(g, inp(o)); if (died(g)) dead = true; if (o) o = Object.assign({}, o, { rec: false, rev: false, fwd: false, jumpPressed: false }); if (until && until(g)) break; } };
  go({ right: true }, 400, (s) => s.player.x + s.player.w >= LEFT_EDGE - 6); go(null, 10);
  go({ rec: true }, 1);
  go({ right: true }, 400, (s) => !s.rec);
  go(null, w1);
  for (let i = 0; i < 900 && !dead && g.player.x + g.player.w < RIGHT_EDGE - 0.01; i++) {
    const p = g.player, f = g.fireballs.find((q) => q.vx && q.y > 440);
    const jump = p.grounded && f && f.x - (p.x + p.w / 2) > 0 && f.x - (p.x + p.w / 2) < 45;
    stepGame(g, inp({ right: true, jump: jump || !p.grounded, jumpPressed: jump }));
    if (died(g)) dead = true;
  }
  go(null, w2);
  go({ rev: true, right: true }, 1);
  go({ right: true }, 600, (s) => s.won || (s.player.grounded && !s.echo));
  go({ right: true }, 300, (s) => s.won);
  return { g, dead };
}
{
  const g0 = createGame(L4);
  check('level 4 exists with five fireballs', G.LEVELS[L4].map.every((r) => r.length === 32) && g0.fireballs.length === 5 && onLeft(g0));
  let wins = 0, tries = 0, best = null;
  for (let w1 = 0; w1 <= 100; w1 += 20) for (let w2 = 0; w2 <= 150; w2 += 15) { tries++; const r = playL4(w1, w2); if (!r.dead && r.g.won) { wins++; if (!best) best = r.g; } }
  check('level 4 can be cleared, and timing matters', wins >= 10 && wins < tries, wins + ' of ' + tries + ' timings clear it' + (best ? ', first in ' + (best.clearTicks * C.DT).toFixed(1) + ' s' : ''));
  check('a clear needs the tape: one recording, one echo', !!best && best.stats.tapes === 1 && best.stats.echoes === 1);
  let reach = -Infinity, crossed = false;
  for (let lead = 0; lead <= 12; lead++) {
    const g = createGame(L4);
    run(g, { right: true }, 400, (s) => s.player.x + s.player.w >= LEFT_EDGE - lead * 3);
    stepGame(g, inp({ right: true, jump: true, jumpPressed: true }));
    runSafe(g, { right: true, jump: true }, 300, (s) => s.player.grounded);
    reach = Math.max(reach, g.player.x + g.player.w);
    if (g.won || onRight(g)) crossed = true;
  }
  check('a plain jump still cannot cross', !crossed && reach < RIGHT_EDGE, 'best reach x=' + reach.toFixed(0));
}

console.log('\n27. Level 4 fuzz: random keys for 200,000 ticks');
{
  let seed = 9001;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = createGame(L4);
  let bad = 0, hintBad = 0, wins = 0, burnt = 0, shot = 0, state = inp();
  for (let i = 0; i < 200000; i++) {
    if (i % 7 === 0) state = inp({ left: rnd() < 0.35, right: rnd() < 0.5, jump: rnd() < 0.3 });
    stepGame(g, Object.assign({}, state, { jumpPressed: rnd() < 0.05, rec: rnd() < 0.01, fwd: rnd() < 0.008, rev: rnd() < 0.012, restart: rnd() < 0.0002 }));
    const by = diedBy(g); if (by === 'Burnt') burnt++; if (by === 'Missile') shot++;
    const p = g.player;
    try { if (typeof G.LEVELS[L4].hint(g) !== 'string') hintBad++; } catch (err) { hintBad++; }
    if (!isFinite(p.x) || !isFinite(p.y) || G.overlapsSolid(g.level, p.x, p.y, p.w, p.h) || G.hazardHit(g)) bad++;
    if (g.missiles.some((m) => !isFinite(m.x) || !isFinite(m.y)) || g.fireballs.some((f) => !isFinite(f.x) || !isFinite(f.y)) || g.missiles.length > 4) bad++;
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('never inside rock or left touching a hazard, no NaN, hint never throws', bad === 0 && hintBad === 0, bad + ' bad ticks');
  console.log('  info random play cleared level 4 ' + wins + ' times, burnt ' + burnt + ' times, hit by missiles ' + shot + ' times');
}

/* ---------------- Icicles (objects you can replay), ice, level 5 "Cold Snap" ---------------- */
const L5 = G.LEVELS.findIndex((l) => l.name === 'Cold Snap');
const ONCE = ['rec', 'rev', 'fwd', 'jumpPressed', 'select', 'pick', 'restart', 'clips', 'ghost'];
// Like run(), but also lets go of F / a click after one tick, and stops if the player dies.
function go(g, o, ticks, until) {
  for (let i = 0; i < ticks; i++) {
    stepGame(g, inp(o));
    if (g.events.some((e) => e.type === 'die')) { g.diedBy = g.events.find((e) => e.type === 'die').by; return i + 1; }
    if (o) { o = Object.assign({}, o); for (const k of ONCE) delete o[k]; }
    if (until && until(g)) return i + 1;
  }
  return ticks;
}
const fallen = (ic) => (ic.tape ? ic.tape.reduce((a, b) => a + b, 0) : 0);
const inSolid = (g) => G.overlapsSolid(g.level, g.player.x, g.player.y, g.player.w, g.player.h);
const tlAt = (o) => G.timeline(o).at;
// Opens the time slider on o with a click, slides it to `to`, and lets go (keep: leave it open). Returns where it got to.
function bend(g, o, to, keep) {
  go(g, { pick: { x: o.x + o.w / 2, y: o.y + Math.max(o.h, 2) / 2 } }, 1);
  if (!g.scrub || g.scrub.o !== o) return -1;
  const span = G.timeline(o).span;
  for (let i = 0; i < 600 && tlAt(o) !== to; i++) { const b = tlAt(o); stepGame(g, inp({ scrubTo: to / span })); if (tlAt(o) === b) break; }
  const got = tlAt(o);
  if (!keep) go(g, { select: true }, 1);
  return got;
}

console.log('\n28. Icicles');
{
  const def = { name: 'icicle test', map: [
    '##########',
    '#...i...F#',
    '#........#',
    '#........#',
    '#........#',
    '#.P......#',
    '##########',
  ] };
  const HOME = T, FLOOR5 = 6 * T;
  let g = createGame(def), ic = g.icicles[0];
  check('an icicle starts hanging, two tiles tall, and is solid', g.icicles.length === 1 && ic.state === 'hang' && ic.y === HOME && ic.h === 2 * T && G.overlapsSolid(g.level, 4 * T + 5, T + 5, 5, 5) && !G.overlapsSolid(g.level, 5 * T + 5, T + 5, 5, 5));
  go(g, null, 120);
  check('it stays put while nobody walks under it', ic.state === 'hang' && ic.y === HOME);
  const warn = (go(g, { right: true }, 200, (s) => s.icicles[0].state === 'shake'), go(g, { right: true }, 200, (s) => s.icicles[0].state === 'fall'));
  check('walking under it sets it off after a short warning', warn === G.ICICLE_SHAKE, warn + ' ticks of shaking');
  go(g, { right: true }, 200, (s) => s.icicles[0].state === 'rest');
  check('keep moving and it misses you; it lands flat side up on the floor', !g.diedBy && ic.state === 'rest' && Math.abs(ic.y + ic.h - FLOOR5) < 1e-9, 'top at y=' + ic.y);
  check('its fall is saved as a tape', Math.abs(fallen(ic) - (FLOOR5 - 2 * T - HOME)) < 1e-9, fallen(ic).toFixed(1) + ' px in ' + ic.tape.length + ' ticks');

  // stop underneath: it lands on you
  let k = createGame(def);
  go(k, { right: true }, 200, (s) => s.player.x + s.player.w / 2 >= 4.5 * T);
  go(k, null, 200, (s) => !!s.diedBy);
  check('stand under it and it kills you; everything goes back to the start', k.diedBy === 'Icicle' && k.icicles[0].state === 'hang' && k.icicles[0].y === HOME && Math.abs(k.player.x - k.level.spawn.x) < 1e-9, k.diedBy || 'survived');

  // the flat top is a platform
  go(g, { left: true }, 200, (s) => s.player.x <= ic.x + ic.w + 0.01);     // walk back until it blocks you
  const blocked = g.player.x;
  go(g, { left: true }, 20);
  check('a fallen icicle is solid: you cannot walk through it', Math.abs(g.player.x - (ic.x + ic.w)) < 1e-9 && Math.abs(blocked - g.player.x) < 1e-9 && !inSolid(g), 'stopped at x=' + g.player.x.toFixed(1));
  go(g, { left: true, jump: true, jumpPressed: true }, 14); go(g, { jump: true }, 80, (s) => s.player.grounded); go(g, null, 3);
  check('you can stand on a fallen icicle', g.player.grounded && Math.abs(feet(g) - ic.y) < 1e-9 && !inSolid(g), 'feet ' + feet(g).toFixed(1));

  // the time slider
  go(g, { select: true }, 1);
  const opened = !!g.scrub && g.scrub.o === ic && g.sel === 0, t1 = g.tick;
  go(g, null, 30);
  check('F opens the time slider on the icicle and the game stands still', opened && g.tick === t1 && Math.abs(feet(g) - ic.y) < 1e-9);
  const before = feet(g);
  go(g, { left: true }, 1);
  const oneTap = tlAt(ic);
  check('a tap of A winds it back one tick and carries you up with it', oneTap === ic.tape.length - 1 && feet(g) < before && Math.abs(feet(g) - ic.y) < 1e-9);
  go(g, null, 2); go(g, { left: true }, 400);                      // hold it: this room is so low that you meet the roof
  const stuck = tlAt(ic);
  check('held down, it keeps winding until you are squeezed against the roof, then stops', stuck > 0 && stuck < oneTap && !inSolid(g) && g.player.y >= T - 1e-9 && g.player.y < T + 14 && Math.abs(feet(g) - ic.y) < 1e-9 && !!g.note && /in the way/.test(g.note.text), 'stopped at tick ' + stuck + ', head at y=' + g.player.y.toFixed(1));
  go(g, { select: true }, 1);
  check('letting go part way: first it wobbles', !g.scrub && g.sel === -1 && ic.state === 'shake' && g.stats.objects === 1);
  go(g, null, 120);
  check('then time runs on: it falls back to the floor with you on it, unharmed', ic.state === 'rest' && tlAt(ic) === ic.tape.length && Math.abs(ic.y + ic.h - FLOOR5) < 1e-9 && g.player.grounded && Math.abs(feet(g) - ic.y) < 1e-9 && !inSolid(g) && !g.diedBy);
  go(g, { rev: true }, 1);
  check('with the slider shut Q is still your own tape', !g.scrub && !!g.note && /No tape/.test(g.note.text));

  // nobody on it: it goes all the way home and hangs again
  go(g, { right: true }, 90, (s) => s.player.grounded && feet(s) > FLOOR5 - 1); go(g, { right: true }, 30);
  const home = bend(g, ic, 0);
  check('with nobody on it, it winds all the way back and hangs again', home === 0 && ic.state === 'hang' && ic.y === HOME);
  go(g, null, 120);
  check('it does not fall again until you walk under it', ic.state === 'hang');
  go(g, { left: true }, 200, (s) => s.icicles[0].state === 'shake'); go(g, { left: true }, 200, (s) => s.icicles[0].state === 'rest');
  check('walk under it and it falls again', !g.diedBy && ic.state === 'rest' && Math.abs(ic.y + ic.h - FLOOR5) < 1e-9);

  // cannot be slid into you (the player is put under it by hand: walking there would set it off)
  bend(g, ic, 3, true);
  g.player.x = ic.x + 6;
  const into = bend(g, ic, ic.tape.length, true);
  check('it cannot be slid down onto you: the slider stops above your head', into < ic.tape.length && ic.y + ic.h <= g.player.y + 1e-6 && !inSolid(g) && !g.diedBy, 'stopped at tick ' + into);
  g.player.x = 6.5 * T;
  bend(g, ic, ic.tape.length);

  // melting
  go(g, { pick: { x: ic.x + 15, y: ic.y + 30 } }, 1);
  go(g, { rev: true }, 1); go(g, { right: true }, 400);
  const parked = tlAt(ic);
  go(g, null, 2); go(g, { right: true }, 1);
  check('holding D stops at "landed"; press again and it starts to melt from the top', parked === ic.tape.length && tlAt(ic) === parked + 1 && ic.h < 2 * T && Math.abs(ic.y + ic.h - FLOOR5) < 1e-9);
  go(g, { fwd: true }, 1); const end = tlAt(ic); go(g, { rev: true }, 1);
  check('E jumps to the next notch (melted), Q back to the one before (landed)', end === ic.tape.length + G.MELT && tlAt(ic) === ic.tape.length && ic.h === 2 * T);
  go(g, { fwd: true }, 1); go(g, { select: true }, 1);
  check('let go of a melted icicle and it is gone for good', ic.state === 'gone' && g.objs.indexOf(ic) < 0 && !G.overlapsSolid(g.level, ic.x + 5, FLOOR5 - 20, 5, 5));
  go(g, { select: true }, 1);
  check('there is nothing left to pick', !g.scrub && g.sel === -1);

  // refusals
  k = createGame(def);
  go(k, { select: true }, 1);
  check('an icicle that has never fallen has no past to wind back', !k.scrub && !!k.note && /not fallen/.test(k.note.text) && k.stats.objects === 0);
  go(k, { right: true }, 200, (s) => s.icicles[0].state === 'rest'); go(k, null, 10);
  go(k, { jump: true, jumpPressed: true }, 1); go(k, { jump: true }, 8); go(k, { select: true, jump: true }, 1);
  check('you have to be standing on something to bend time', !k.scrub && !!k.note && /Stand on/.test(k.note.text));
  check('levels 1 to 4 have nothing to bend, and F does nothing there', [0, 1, 2, 3].every((i) => { const q = createGame(i); stepGame(q, inp({ select: true })); return q.objs.length === 0 && !q.scrub && q.sel === -1; }));
}

console.log('\n29. Cracked ice and slippery ice');
{
  const def = { name: 'cracked test', map: [
    '##########',
    '#...i....#',
    '#........#',
    '#.P......#',
    '####C#####',
    '#........#',
    '#........#',
    '#..F.....#',
    '##########',
  ] };
  const g = createGame(def), ic = g.icicles[0];
  check('cracked ice is solid to you', G.overlapsSolid(g.level, 4 * T + 5, 4 * T + 5, 5, 5) && g.level.ice[4][4] === 2);
  go(g, { right: true }, 200, (s) => s.icicles[0].state === 'shake');
  let smashed = 0;
  for (let i = 0; i < 300 && ic.state !== 'rest'; i++) { go(g, null, 1); if (g.events.some((e) => e.type === 'iceSmash')) smashed++; }
  check('a falling icicle smashes through cracked ice and carries on down', smashed === 1 && g.level.grid[4][4] === 0 && Math.abs(ic.y + ic.h - 8 * T) < 1e-9, 'landed with its top at y=' + ic.y);
  check('the longer fall is the one on its tape', Math.abs(fallen(ic) - (8 * T - 2 * T - T)) < 1e-9, fallen(ic).toFixed(1) + ' px');
  check('plain rock is not smashed', g.level.grid[8][4] === 1 && g.level.grid[4][3] === 1);
  go(g, { right: true }, 200, (s) => feet(s) > 4 * T + 1);
  go(g, null, 200, (s) => s.player.grounded);
  go(g, { left: true }, 200, (s) => s.won);
  check('the hole it leaves is a way through', g.won && !g.diedBy);
  stepGame(g, inp({ restart: true }));
  check('a restart puts the cracked ice and the icicle back', g.level.grid[4][4] === 1 && g.level.ice[4][4] === 2 && g.icicles[0].state === 'hang' && g.icicles[0].y === T && g.icicles[0].tape === null);

  {
    const sheet = { name: 'sheet test', map: [
      '##########',
      '#...i....#',
      '#........#',
      '#.P......#',
      '###CCC####',
      '#........#',
      '#........#',
      '#..F.....#',
      '##########',
    ] };
    const q = createGame(sheet), hm = q.icicles[0];
    go(q, { right: true }, 200, (s) => s.icicles[0].state === 'shake'); go(q, { left: true }, 20); go(q, null, 300, (s) => s.icicles[0].state === 'rest');
    const allGone = [3, 4, 5].every((c) => q.level.grid[4][c] === 0);
    const k0 = hm.smash[0].k;
    bend(q, hm, k0);
    const mended = [3, 4, 5].every((c) => q.level.grid[4][c] === 1 && q.level.ice[4][c] === 2);
    go(q, null, 60);
    check('a whole sheet of cracked ice goes at once, and mends when the icicle is wound back past the break', allGone && mended, 'break at tick ' + k0 + ' of ' + hm.tape.length);
    check('set down at the moment before the break, the icicle settles on the ice without breaking it', hm.state === 'rest' && hm.tape.length <= k0 + 1 && Math.abs(hm.y + hm.h - 4 * T) < 1e-9 && [3, 4, 5].every((c) => q.level.ice[4][c] === 2));
    bend(q, hm, 0);
    go(q, { right: true }, 200, (s) => s.icicles[0].state === 'shake'); go(q, { left: true }, 20); go(q, null, 300, (s) => s.icicles[0].state === 'rest');
    check('wound all the way back it falls from the top, and the sheet breaks again', [3, 4, 5].every((c) => q.level.grid[4][c] === 0) && !q.diedBy);
  }

  const slip = { name: 'slip test', map: [
    '...................F',
    '.P..................',
    '#####IIIIIIIIII#####',
  ] };
  const stop = (fromX) => { const s = createGame(slip); run(s, { right: true }, 400, (q) => q.player.x >= fromX); const x0 = s.player.x; run(s, null, 300, (q) => q.player.vx === 0); return s.player.x - x0; };
  const rock = stop(3 * T), ice = stop(7 * T);
  check('you slide a long way on ice, and stop at once on rock', rock < 12 && ice > 60 && ice < 4 * T, 'rock ' + rock.toFixed(1) + ' px, ice ' + ice.toFixed(1) + ' px');
  const start = (x) => { const s = createGame(slip); s.player.x = x; run(s, null, 5); run(s, { right: true }, 10); return s.player.vx; };
  check('ice is slow to get going on', start(8 * T) < start(2 * T) * 0.6, 'after 10 ticks: ' + start(8 * T).toFixed(0) + ' px/s on ice, ' + start(2 * T).toFixed(0) + ' on rock');
  const s = createGame(slip); s.player.x = 8 * T; run(s, null, 5);
  check('onIce knows what you are standing on', G.onIce(s.level, s.player) && !G.onIce(createGame(slip).level, createGame(slip).player));
}

console.log('\n30. Level 5 "Cold Snap"');
// Plays level 5 the intended way. wait: ticks to dawdle on the lift before opening its slider.  drift: hold D while dropping down the hole.
function playL5(wait, drift, stopAt) {
  const g = createGame(L5);
  const [lift, drill, first] = g.icicles;
  const done = (name) => stopAt === name || !!g.diedBy;
  go(g, { right: true }, 200, () => first.state === 'rest'); if (done('first')) return g;
  go(g, { right: true }, 300, () => lift.state !== 'hang');
  go(g, { left: true }, 8); go(g, null, 200, () => lift.state === 'rest'); if (done('hall')) return g;
  go(g, { right: true, jump: true, jumpPressed: true }, 80, (s) => s.player.grounded && feet(s) < 12 * T + 1); go(g, null, 3); if (done('onLift')) return g;
  go(g, null, wait);
  { let at = lift.cum.findIndex((c) => lift.home + c > 6 * T) - 1; bend(g, lift, at); }      // wind it back until you are level with the gallery
  go(g, { right: true }, 300, (s) => s.player.grounded && s.player.x > 18 * T); if (done('gallery')) return g;
  go(g, { right: true }, 300, () => drill.state !== 'hang');
  go(g, { left: true }, 8); go(g, null, 300, () => drill.state === 'rest'); if (done('hole')) return g;
  go(g, { rec: true }, 1);
  go(g, { right: true }, 300, (s) => feet(s) > 6 * T + 1);
  go(g, drift ? { right: true } : null, 300, (s) => !s.rec); if (done('dropped')) return g;
  go(g, { right: true }, 300, (s) => s.player.grounded && feet(s) > 16 * T - 1);
  go(g, { left: true }, 300, (s) => s.player.x < 668);
  go(g, { right: true }, 300, (s) => s.player.grounded && s.player.x + s.player.w > 25.7 * T);
  go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, 200, (s) => s.player.grounded);
  go(g, { right: true }, 60); if (done('wall')) return g;
  go(g, { rev: true, right: true }, 1);
  go(g, { right: true }, 500, (s) => s.won);
  return g;
}
{
  const g0 = createGame(L5);
  check('level 5 exists: 32 wide, one screen tall, three icicles, a start and a flag', L5 === 4 && G.LEVELS[L5].map.every((r) => r.length === 32) && G.LEVELS[L5].map.length === 18 && g0.icicles.length === 3 && g0.player.grounded);
  let wins = 0, tries = 0, first = null;
  for (const wait of [0, 7, 30]) for (const drift of [false, true]) { tries++; const g = playL5(wait, drift); if (g.won && !g.diedBy) { wins++; if (!first) first = g; } }
  check('the intended route clears it every time', wins === tries, wins + ' of ' + tries + (first ? ', first in ' + (first.clearTicks * C.DT).toFixed(1) + ' s' : ''));
  check('a clear uses one bend of time, one tape and one echo of your own', !!first && first.stats.objects === 1 && first.stats.tapes === 1 && first.stats.echoes === 1, first ? JSON.stringify(first.stats) : '');

  // not skippable
  {
    const g = playL5(0, false, 'first');
    check('run under the first icicle and it lands behind you', !g.diedBy && g.icicles[2].state === 'rest' && g.player.x > g.icicles[2].x + T, 'you at x=' + g.player.x.toFixed(0) + ', it at x=' + g.icicles[2].x);
  }
  let up = false;
  let best = Infinity;
  for (let lead = 0; lead <= 12; lead++) {
    const g = playL5(0, false, 'onLift');                          // standing on the fallen lift icicle, next to the cliff
    go(g, { left: true }, lead);
    let top = feet(g);
    go(g, { right: true, jump: true, jumpPressed: true }, 1);
    for (let i = 0; i < 120; i++) { go(g, { right: true, jump: true }, 1); top = Math.min(top, feet(g)); if (g.player.grounded) break; }
    best = Math.min(best, top); if (g.player.grounded && feet(g) < 6 * T + 1) up = true;
  }
  // the cheekiest try: record a jump off the top of the icicle, climb back on, and reverse it
  let cheek = Infinity, rise = 0;
  for (let lean = 0; lean <= 30; lean += 3) {
    const g = playL5(0, false, 'onLift');
    go(g, { rec: true }, 1);
    go(g, { left: true, jump: true, jumpPressed: true }, 1); go(g, { left: lean > 0, jump: true }, lean); go(g, { jump: true }, 200, (s) => !s.rec);
    rise = Math.max(rise, g.tape ? g.tape.rise : 0);
    go(g, { right: true }, 60); go(g, { left: true }, 6);
    go(g, { right: true, jump: true, jumpPressed: true }, 80, (s) => s.player.grounded && feet(s) < 12 * T + 1); go(g, null, 3);
    const onIt = Math.abs(feet(g) - 12 * T) < 1e-9;
    go(g, { rev: true, right: true }, 1);
    let top = feet(g);
    for (let i = 0; i < 200; i++) { go(g, { right: true }, 1); top = Math.min(top, feet(g)); if (g.player.grounded && !g.echo) break; }
    if (onIt) cheek = Math.min(cheek, top);
    if (g.player.grounded && feet(g) < 6 * T + 1) up = true;
  }
  check('nor by reversing your own best tape from on top of it', !up && cheek > 6 * T && rise > 4 * T, 'a ' + (rise / T).toFixed(1) + ' tile tape gets feet to y=' + cheek.toFixed(0) + ', gallery floor at ' + 6 * T);
  check('the gallery cannot be reached by jumping off the icicle: it has to lift you', !up && best > 6 * T, 'best jump gets feet to y=' + best.toFixed(0) + ', gallery floor at ' + 6 * T);
  {
    const g = playL5(0, false, 'gallery');
    check('the cracked ice is solid until an icicle breaks it', g.level.ice[6][21] === 2 && G.overlapsSolid(g.level, 21 * T + 5, 6 * T + 5, 5, 5) && feet(g) === 6 * T);
    const h = playL5(0, false, 'hole');
    check('the third icicle smashes it and lands at the bottom of the chamber', h.level.grid[6][21] === 0 && Math.abs(h.icicles[1].y + 2 * T - 16 * T) < 1e-9 && Math.abs(fallen(h.icicles[1]) - 11 * T) < 1e-9);
  }
  best = Infinity; up = false;
  for (let lead = 0; lead <= 3; lead++) {                          // any further back and you are in the spikes
    const g = playL5(0, true, 'wall');
    go(g, { left: true }, lead);
    let top = feet(g);
    go(g, { right: true, jump: true, jumpPressed: true }, 1);
    for (let i = 0; i < 120; i++) { go(g, { right: true, jump: true }, 1); top = Math.min(top, feet(g)); if (g.player.grounded) break; }
    best = Math.min(best, top); if (g.won || (g.player.grounded && feet(g) < 9 * T + 1)) up = true;
  }
  check('the last wall is too high to jump: it needs your own tape', !up && best > 9 * T, 'best jump gets feet to y=' + best.toFixed(0) + ', flag ledge at ' + 9 * T);

  // the lift is forgiving, and the chamber is not a dead end
  {
    const g = playL5(0, false, 'onLift'), lift = g.icicles[0];
    const up = bend(g, lift, 0, true), top = feet(g), clean = !inSolid(g);
    const down = bend(g, lift, lift.tape.length);
    check('ride the lift as far as it goes: the roof stops it, nothing overlaps, and it brings you back down', up > 0 && clean && top < 5 * T && down === lift.tape.length && lift.state === 'rest' && Math.abs(feet(g) - 12 * T) < 1e-9 && !inSolid(g), 'rode up to feet y=' + top.toFixed(0));
  }
  {
    const g = playL5(0, false, 'hole'), drill = g.icicles[1];
    go(g, { right: true }, 300, (s) => feet(s) > 6 * T + 1); go(g, null, 300, (s) => s.player.grounded);      // dropped in without recording
    const onIt = Math.abs(feet(g) - 14 * T) < 1e-9;
    bend(g, drill, drill.smash[0].k);                               // wind it back to just before it broke the ice
    const mended = g.level.ice[6][21] === 2;
    go(g, { left: true }, 400, (s) => s.player.x < 19.8 * T); go(g, null, 60, (s) => s.player.grounded);
    check('forgot to record? the icicle lifts you back out of the chamber, and the ice mends under it', onIt && mended && drill.state === 'rest' && !g.diedBy && Math.abs(feet(g) - 6 * T) < 1e-9 && g.player.x < 21 * T, 'feet y=' + feet(g).toFixed(0) + ' x=' + g.player.x.toFixed(0));
    bend(g, drill, 0);
    go(g, { right: true }, 300, () => drill.state === 'shake'); go(g, { left: true }, 8); go(g, null, 300, () => drill.state === 'rest');
    check('wind it back up, walk under it, and the hole is back', g.level.grid[6][21] === 0 && Math.abs(drill.y + 2 * T - 16 * T) < 1e-9 && !g.diedBy);
  }
  {
    const g = playL5(0, false, 'dropped');
    const cp = g.checkpoint;
    go(g, { right: true }, 400, (s) => !!s.diedBy);                // walk into the spikes
    check('dying in the chamber puts you back in the gallery with your tape', g.diedBy === 'Spikes' && !!cp && cp.r === 5 && Math.abs(feet(g) - 6 * T) < 1e-9 && !!g.tape && g.tape.rise > 7 * T, 'checkpoint ' + JSON.stringify(cp));
  }
}

console.log('\n31. Level 5 fuzz: random keys and clicks for 300,000 ticks');
{
  let seed = 4242;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = createGame(L5);
  let bad = 0, hintBad = 0, wins = 0, deaths = 0, replays = 0, state = inp();
  for (let i = 0; i < 300000; i++) {
    if (i % 7 === 0) state = inp({ left: rnd() < 0.3, right: rnd() < 0.55, jump: rnd() < 0.3 });
    const ic = g.icicles[Math.floor(rnd() * 3)];
    const before = g.stats.objects;
    stepGame(g, Object.assign({}, state, {
      jumpPressed: rnd() < 0.05, rec: rnd() < 0.01, fwd: rnd() < 0.01, rev: rnd() < 0.015, restart: rnd() < 0.00005,
      select: rnd() < 0.02, pick: rnd() < 0.005 ? { x: ic.x + 15, y: ic.y + 30 } : null, scrubTo: rnd() < 0.03 ? rnd() : null,
    }));
    if (g.stats.objects > before) replays++;
    const died = g.events.some((e) => e.type === 'die'); if (died) deaths++;
    const p = g.player;
    try { if (typeof G.LEVELS[L5].hint(g) !== 'string') hintBad++; } catch (err) { hintBad++; }
    if (!isFinite(p.x) || !isFinite(p.y) || inSolid(g) || (!g.scrub && G.hazardHit(g))) bad++;
    for (const q of g.icicles) if (!isFinite(q.y) || q.x !== Math.round(q.x / T) * T || (q.h > 0.01 && G.overlapsSolid(g.level, q.x, q.y, q.w, q.h, q)) || q.y < q.home - 1e-6) bad++;
    for (const q of g.icicles) if (q.tape && q.state !== 'fall' && q.state !== 'shake' && q.state !== 'gone' && Math.abs(q.y - (q.home + q.cum[q.at] + q.H * q.melt / G.MELT)) > 1e-6) bad++;
    if (g.sel < -1 || g.sel >= g.objs.length) bad++;
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('never inside rock or an icicle, icicles never inside rock or each other, no NaN, hint never throws', bad === 0 && hintBad === 0, bad + ' bad ticks, ' + hintBad + ' bad hints');
  console.log('  info random play: ' + replays + ' bends of time, ' + deaths + ' deaths, cleared level 5 ' + wins + ' times');
}

console.log('\n32. Twins, ice blocks, pools, snowballs and drips');
{
  const twins = { name: 'twin test', map: [
    '###########',
    '#..j...J..#',
    '#.........#',
    '#.........#',
    '#.........#',
    '#.P......F#',
    '###########',
  ] };
  let g = createGame(twins), [a, b] = g.icicles;
  check('twins start one up, one down, linked, with their falls already on tape', a.twin === b && b.twin === a && a.state === 'twin' && a.y === T && Math.abs(b.y + b.h - 6 * T) < 1e-9 && a.tape.length > 3 && G.timeline(a).meltFrom === -1 && G.timeline(a).span === a.tape.length);
  go(g, { right: true }, 60, (s) => s.player.x + 9 >= 3.5 * T); go(g, null, 90);
  check('a twin never falls on its own, even with you under it', a.state === 'twin' && a.y === T && !g.diedBy);
  go(g, { right: true }, 60, (s) => s.player.x + 9 >= 5.5 * T); go(g, null, 10);
  const mid = Math.floor(a.tape.length * 0.6);
  bend(g, a, mid);
  const fa = a.cum[mid] / a.cum[a.tape.length], fb = (b.y - b.home) / b.cum[b.tape.length];
  check('slide one down and the other rises by the same share of its travel', Math.abs(fa + fb - 1) < 0.2 && b.y < 4 * T - 1, 'near ' + (fa * 100).toFixed(0) + '% down, far ' + (fb * 100).toFixed(0) + '% down');
  bend(g, a, a.tape.length);
  check('all the way: they have swapped places', Math.abs(a.y + a.h - 6 * T) < 1e-9 && b.y === T);
  go(g, { right: true }, 200, (s) => s.player.x + 9 >= 7.5 * T); go(g, null, 10);       // stand under the far one
  const tried = bend(g, a, 0);
  check('if one twin is blocked (by you), neither moves any further', tried > 0 && b.y + b.h <= g.player.y + 1e-6 && !inSolid(g) && !g.diedBy && Math.abs((a.y - a.home) - a.cum[tried]) < 1e-9, 'near twin stopped at tick ' + tried);

  const melt = { name: 'block test', map: [
    '#############',
    '#...........#',
    '#...........#',
    '#B..........#',
    '#B.P......F.#',
    '#####uuu#####',
    '#####uuu#####',
    '#############',
  ] };
  g = createGame(melt);
  let blk = g.blocks[0], pool = g.pools[0];
  check('an ice block is solid and can be picked; a dry basin cannot', g.blocks.length === 1 && blk.h === 2 * T && G.overlapsSolid(g.level, T + 5, 3 * T + 5, 5, 5) && g.objs.indexOf(blk) >= 0 && g.pools.length === 1 && !pool.wet && pool.cells.length === 6 && g.objs.indexOf(pool) < 0);
  go(g, { left: true, jump: true, jumpPressed: true }, 1); go(g, { left: true, jump: true }, 90, (s) => s.player.grounded && Math.abs(feet(s) - blk.y) < 1); go(g, null, 5);
  const onBlock = Math.abs(feet(g) - 3 * T) < 1e-9;
  bend(g, blk, 30);
  check('it melts down from the top, and you sink with it', onBlock && Math.abs(blk.h - T) < 1e-9 && Math.abs(blk.y - 4 * T) < 1e-9 && Math.abs(feet(g) - 4 * T) < 1e-9 && !inSolid(g));
  go(g, null, 10);
  bend(g, blk, G.MELT);
  check('fully melted and let go, it is gone and the water fills the nearest dry basin', blk.gone && g.objs.indexOf(blk) < 0 && pool.wet && g.objs.indexOf(pool) >= 0 && !G.overlapsSolid(g.level, T + 5, 4 * T + 5, 5, 5));
  go(g, { right: true }, 300, (s) => !!s.diedBy);
  check('deep water kills, and dying puts the block back and empties the basin', g.diedBy === 'Icy water' && !g.blocks[0].gone && !g.pools[0].wet);
  g.diedBy = ''; blk = g.blocks[0]; pool = g.pools[0];
  bend(g, blk, G.MELT); bend(g, pool, 0);
  check('slide the pool back and it freezes into slippery ice', [5, 6, 7].every((c) => g.level.grid[5][c] === 1 && g.level.ice[5][c] === 1));
  go(g, { right: true }, 300, (s) => s.player.x + 9 > 5.1 * T); go(g, { left: true }, 60, (s) => s.player.vx <= 0); go(g, null, 5);
  const onIce = g.player.grounded && Math.abs(feet(g) - 5 * T) < 1e-9 && !g.diedBy && g.player.x > 5 * T && g.player.x + 18 < 8 * T;
  bend(g, pool, G.POOL_N);
  go(g, null, 60, (s) => !!s.diedBy);
  check('you can stand on it; thaw it under your own feet and you go in', onIce && g.diedBy === 'Icy water');
  g = createGame(melt); bend(g, g.blocks[0], G.MELT); bend(g, g.pools[0], 0);
  go(g, { right: true }, 400, (s) => s.won);
  check('melt, freeze, cross: the frozen pool is the bridge', g.won && !g.diedBy);
  const lonely = createGame({ name: 'no basin', map: ['######', '#B..F#', '#B.P.#', '######'] });
  bend(lonely, lonely.blocks[0], G.MELT);
  check('with no basin near, a melted block is simply gone', lonely.blocks[0].gone && lonely.objs.length === 0);

  const roll = { name: 'ball test', map: [
    '################',
    '#..............#',
    '#..............#',
    '#P.O......o...F#',
    '####^^^^^^######',
    '################',
  ] };
  g = createGame(roll);
  let ball = g.balls[0];
  check('a snowball rests big where it stopped', ball.w === G.BALL_BIG && ball.h === G.BALL_BIG && Math.abs(ball.x + 30 - 3.5 * T) < 1e-9 && Math.abs(ball.y + ball.h - 4 * T) < 1e-9 && G.overlapsSolid(g.level, 3.5 * T, 3 * T, 4, 4));
  {
    let crossed = 0;
    for (let lead = 0; lead <= 40; lead += 2) {
      const q = createGame(roll);
      go(q, { right: true, jump: true, jumpPressed: true }, 1); go(q, { right: true, jump: true }, 60, (s) => s.player.grounded); go(q, null, 5);   // up on the ball
      go(q, { right: true }, lead); go(q, { right: true, jump: true, jumpPressed: true }, 1); go(q, { right: true, jump: true }, 200, (s) => s.player.grounded || !!s.diedBy);
      go(q, { right: true }, 200, (s) => s.won || !!s.diedBy);
      if (q.won) crossed++;
    }
    check('the spikes cannot be jumped, even from the top of the ball', crossed === 0, crossed + ' of 21 run-ups got across');
  }
  go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, 90, (s) => s.player.x + 9 > ball.x + 26); go(g, { jump: true }, 90, (s) => s.player.grounded); go(g, null, 10);
  const up = Math.abs(feet(g) - ball.y) < 1e-9;
  bend(g, ball, 0);
  check('stand on it and wind it back: it rolls home, shrinking, and carries you over the spikes', up && ball.w === G.BALL_SMALL && Math.abs(ball.x + ball.w / 2 - 10.5 * T) < 1e-9 && Math.abs(feet(g) - ball.y) < 1e-9 && g.player.x > 10 * T - 9 && !g.diedBy && !inSolid(g));
  go(g, { right: true }, 20, (s) => s.player.x > ball.x + ball.w + 2); go(g, null, 20);
  bend(g, ball, G.BALL_N);
  go(g, { left: true }, 60, (s) => s.player.x < 10.2 * T); go(g, null, 10);
  const stopped = bend(g, ball, 0);
  check('it will not roll into you', stopped > 0 && ball.x + ball.w <= g.player.x + 1e-6 && !inSolid(g), 'stopped at ' + stopped + ' of ' + G.BALL_N);
  go(g, { right: true }, 200, (s) => s.won);
  check('and the far side is where the flag is', g.won && !g.diedBy);

  const grow = { name: 'drip test', map: [
    '########',
    '#..d..F#',
    '#......#',
    '#......#',
    '#......#',
    '#P.....#',
    '########',
  ] };
  g = createGame(grow);
  const drip = g.drips[0];
  check('a drip can be picked, and there is no icicle yet', g.icicles.length === 0 && g.objs.indexOf(drip) >= 0);
  bend(g, drip, 30);
  check('half grown it is still only a drip', !drip.done && drip.at === 30 && g.icicles.length === 0);
  bend(g, drip, G.DRIP_N);
  const ic = g.icicles[0];
  check('fully grown it is a real icicle, hanging', drip.done && g.icicles.length === 1 && ic.state === 'hang' && ic.y === T && g.objs.indexOf(drip) < 0 && G.overlapsSolid(g.level, 3 * T + 5, T + 5, 5, 5));
  go(g, { right: true }, 200, (s) => ic.state === 'shake'); go(g, { left: true }, 20); go(g, null, 200, (s) => ic.state === 'rest');
  const fell = Math.abs(ic.y + ic.h - 6 * T) < 1e-9;
  const wound = bend(g, ic, 4);
  go(g, null, 200, () => ic.state === 'rest');
  check('it falls when you walk under it, and then it has a slider of its own', fell && wound === 4 && ic.state === 'rest' && !g.diedBy);
}

console.log('\n33. Level 6 "Thaw"');
const L6 = G.LEVELS.findIndex((l) => l.name === 'Thaw');
const hop = (g, q) => { go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, 90, (s) => s.player.grounded && Math.abs(feet(s) - q.y) < 1); };
// Plays level 6 the intended way and stops after the named stage. back: extra ticks to step back from each icicle you set off.
function playL6(stopAt, back) {
  back = back || 0;
  const g = createGame(L6);
  const [lift, hammer, step] = g.icicles, block = g.blocks[0], pool = g.pools[0];
  const done = (name) => stopAt === name || !!g.diedBy;
  // room 1
  go(g, { right: true }, 300, () => lift.state !== 'hang'); go(g, { left: true }, 14 + back); go(g, null, 200, () => lift.state === 'rest'); if (done('r1landed')) return g;
  hop(g, lift); go(g, null, 4); if (done('r1on')) return g;
  let at = lift.cum.findIndex((c) => lift.home + c >= 6 * T); while (lift.home + lift.cum[at] > 208) at--;
  bend(g, lift, at); if (done('r1up')) return g;
  go(g, { right: true }, 200, (s) => s.player.x > 13 * T + 4); go(g, { right: true }, 120, (s) => s.player.grounded); if (done('r2')) return g;
  // room 2
  go(g, { right: true }, 300, () => hammer.state !== 'hang'); go(g, { left: true }, 20 + back); go(g, null, 300, () => hammer.state === 'rest'); if (done('r2smashed')) return g;
  bend(g, hammer, hammer.smash[0].k); go(g, null, 60, () => hammer.state === 'rest'); if (done('r2set')) return g;
  go(g, { right: true }, 300, (s) => s.player.x + s.player.w > hammer.x - 34);
  hop(g, hammer); go(g, { right: true }, 600, (s) => s.player.x > 37.5 * T); if (done('r3')) return g;
  // room 3
  bend(g, block, G.MELT); if (done('r3wet')) return g;
  bend(g, pool, 0); if (done('r3frozen')) return g;
  go(g, { right: true }, 600, () => step.state !== 'hang'); go(g, { left: true }, 50 + back); go(g, null, 300, () => step.state === 'rest'); if (done('r3step')) return g;
  go(g, { right: true }, 300, (s) => s.player.x + s.player.w > step.x - 34);
  hop(g, step); go(g, null, 20);
  go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, 90, (s) => s.player.grounded);
  go(g, { right: true }, 300, (s) => s.won);
  return g;
}
// Best height (lowest feet y) reached by jumping right, over a sweep of run-ups. reached(g) says the attempt got somewhere it should not.
function bestJump(make, leads, reached) {
  let best = Infinity, got = 0;
  for (const lead of leads) {
    const g = make();
    go(g, { left: true }, lead); go(g, null, 3);
    go(g, { right: true, jump: true, jumpPressed: true }, 1);
    for (let i = 0; i < 120; i++) { go(g, { right: true, jump: true }, 1); best = Math.min(best, feet(g)); if (g.player.grounded || g.diedBy) break; }
    go(g, { right: true }, 20);
    if (reached(g)) got++;
  }
  return { best, got };
}
{
  const g0 = createGame(L6);
  check('level 6 exists: one screen tall, three icicles, an ice block standing in a dry basin, no twins, snowballs or drips', L6 === 5 && G.LEVELS[L6].map.length === 18 && g0.icicles.length === 3 && !g0.icicles.some((q) => q.twin) && g0.blocks.length === 1 && g0.pools.length === 1 && !g0.pools[0].wet && g0.balls.length === 0 && g0.drips.length === 0 && g0.player.grounded);
  let wins = 0, first = null;
  for (const back of [0, 6, 15]) { const g = playL6('', back); if (g.won && !g.diedBy) { wins++; first = first || g; } }
  check('the intended route clears it', wins === 3, wins + ' of 3' + (first ? ', first in ' + (first.clearTicks * C.DT).toFixed(1) + ' s with ' + first.stats.objects + ' bends' : ''));
  check('this level has no tape of your own: R, Q and E are refused', (() => { const q = createGame(L6); go(q, { rec: true }, 1); const r = !q.rec && /frozen/.test(q.note.text); go(q, { rev: true }, 1); return r && !q.echo && q.stats.tapes === 0; })());
  { let bad = 0; for (const st of ['r1landed', 'r1on', 'r1up', 'r2', 'r2smashed', 'r2set', 'r3', 'r3wet', 'r3frozen', 'r3step', '']) { const q = playL6(st); try { if (typeof G.LEVELS[L6].hint(q) !== 'string') bad++; } catch (e) { bad++; } if (q.diedBy) bad++; }
    check('every stage of the route is reached alive, and the hint never throws', bad === 0, bad + ' bad stages'); }

  // room 1
  let r = bestJump(() => createGame(L6), [0], (g) => g.player.x > 10 * T);
  const floor1 = r.best;
  r = bestJump(() => playL6('r1on'), [0, 1, 2, 3, 4], (g) => g.player.x > 10 * T);
  check('room 1: the tunnel (floor at y=210) is out of reach from the floor and from the landed icicle', floor1 > 7 * T + 20 && r.best > 7 * T + 10 && r.got === 0, 'best jump: feet y=' + floor1.toFixed(0) + ' from the floor, ' + r.best.toFixed(0) + ' from the icicle');
  {
    const g = playL6('r1up'), lift = g.icicles[0];
    const wobble = lift.state === 'shake' && feet(g) < 7 * T + 1;
    go(g, null, 200, () => lift.state === 'rest'); go(g, null, 10);
    check('room 1: let go and the icicle wobbles, then falls again: stay on it and you are back on the floor', wobble && lift.state === 'rest' && Math.abs(lift.y + lift.h - 13 * T) < 1e-9 && Math.abs(feet(g) - lift.y) < 1e-9 && !g.diedBy && !inSolid(g));
    const m = playL6('r1on'), ic = m.icicles[0];
    bend(m, ic, ic.tape.length + G.MELT); go(m, null, 30);
    check('room 1: melt the icicle and it is gone, with a hint that says so', ic.state === 'gone' && /Melted/.test(G.LEVELS[L6].hint(m)));
    go(m, { restart: true }, 1);
    check('room 1: T starts again with the icicle back', m.icicles[0].state === 'hang' && Math.abs(m.player.x - m.level.spawn.x) < 1e-9);
  }

  // room 2
  {
    let over = 0, tried = 0;
    for (let back = 0; back <= 40; back += 5) for (let jt = 0; jt <= 90; jt += 3) {
      const g = playL6('r2'), hammer = g.icicles[1];
      go(g, { left: true }, back); go(g, null, 4);
      go(g, { right: true }, 300, () => hammer.state !== 'hang');
      go(g, { right: true }, jt); go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, 40);
      go(g, { right: true }, 200, (s) => !!s.diedBy || s.player.x > 31 * T);
      tried++;
      if (!g.diedBy && g.player.x > 31 * T) over++;
    }
    check('room 2: the sheet cannot be sprinted or sprint-jumped before the icicle breaks it', over === 0, over + ' of ' + tried + ' attempts crossed');
    let g = playL6('r2smashed'), hammer = g.icicles[1];
    check('room 2: the icicle takes the whole sheet with it', [18, 24, 30].every((c) => g.level.grid[13][c] === 0) && Math.abs(hammer.y + hammer.h - 16 * T) < 1e-9);
    bend(g, hammer, 0);
    const whole = [18, 24, 30].every((c) => g.level.ice[13][c] === 2) && hammer.state === 'hang';
    go(g, { right: true }, 300, (s) => hammer.state === 'shake' || s.player.x > 20 * T);
    check('room 2: wound all the way back the sheet is whole, but the icicle only falls again', whole && hammer.state === 'shake');
    g = playL6('r2smashed'); hammer = g.icicles[1];
    bend(g, hammer, 6); const mendedUp = g.level.ice[13][24] === 2;
    go(g, null, 300, () => hammer.state === 'rest');
    check('room 2: let go of it high up and it falls and breaks the sheet again', mendedUp && g.level.grid[13][24] === 0 && Math.abs(hammer.y + hammer.h - 16 * T) < 1e-9);
    const h = playL6('r2set');
    check('room 2: set down at the moment before the break, the sheet holds and the icicle sits on it', h.icicles[1].state === 'rest' && [18, 24, 30].every((c) => h.level.ice[13][c] === 2) && Math.abs(h.icicles[1].y + 2 * T - 13 * T) < 1e-9 && h.icicles[1].tape.length === h.icicles[1].at);
    const m = playL6('r2smashed'), hm = m.icicles[1], cp = m.checkpoint;
    bend(m, hm, hm.tape.length + G.MELT);
    const lost = hm.state === 'gone' && m.level.grid[13][20] === 0 && /Melted/.test(G.LEVELS[L6].hint(m));
    go(m, { restart: true }, 1);
    check('room 2: melt it and the sheet never mends; T goes back to the checkpoint with everything rebuilt', lost && !!cp && m.checkpoint && m.checkpoint.c === cp.c && Math.floor((m.player.x + 9) / T) === cp.c && m.icicles[1].state === 'hang' && m.level.ice[13][20] === 2 && m.icicles[0].state === 'hang');
    go(m, { restart: true }, 1);
    check('room 2: T twice goes right back to the start', Math.abs(m.player.x - m.level.spawn.x) < 1e-9 && !m.checkpoint);
  }

  // room 3
  {
    let through = 0, tries = 0;
    for (let lead = 0; lead <= 60; lead += 2) {
      const g = playL6('r3');
      go(g, { right: true }, 300, (s) => s.player.x + 18 > 43 * T - lead);
      for (let j = 0; j < 4 && !g.diedBy && !g.won; j++) { go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, 90, (s) => s.player.grounded || !!s.diedBy); go(g, { right: true }, 6); }
      go(g, { right: true }, 200, (s) => !!s.diedBy || s.won);
      tries++; if (g.won || (!g.diedBy && feet(g) < 9 * T + 1)) through++;
    }
    check('room 3: the dry pit cannot be jumped from the ice block at its edge', through === 0, through + ' of ' + tries + ' run-ups got up the far wall');
    let setOff = 0;
    for (let lead = 0; lead <= 30; lead += 2) for (const turn of [10, 16, 22, 28, 60]) {
      const g = playL6('r3');
      go(g, { right: true }, 300, (s) => s.player.x + 18 > 43 * T - lead);
      go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, turn); go(g, { left: true, jump: true }, 80, (s) => s.player.grounded || !!s.diedBy);
      if (g.icicles[2].state !== 'hang') setOff++;
    }
    check('room 3: the far icicle cannot be set off from the block (so it cannot be a lift out of a dry pit)', setOff === 0, setOff + ' attempts set it off');
    const w = playL6('r3wet');
    const filled = w.pools[0].wet && w.blocks[0].gone && w.pools[0].cells.length === 21;
    go(w, { right: true }, 300, (s) => !!s.diedBy);
    check('room 3: the melted block fills the pit (its own space too), and the water kills', filled && w.diedBy === 'Icy water');
    const f = playL6('r3frozen');
    check('room 3: frozen, the whole pit is one flat sheet of ice', [42, 46, 51].every((c) => f.level.grid[13][c] === 1 && f.level.ice[13][c] === 1));
    r = bestJump(() => { const g = playL6('r3frozen'); go(g, { right: true }, 300, (s) => s.player.x > 46 * T); go(g, null, 60); g.icicles[2].near = true; return g; }, [0, 4, 8, 12], (g) => feet(g) < 9 * T + 1 && g.player.grounded);
    check('room 3: from the ice the wall is too high without the icicle to stand on', r.got === 0 && r.best > 9 * T + 10, 'best jump: feet y=' + r.best.toFixed(0) + ', wall top at ' + 9 * T);
    const s3 = playL6('r3step');
    check('room 3: the far icicle lands on the ice, next to the wall', !s3.diedBy && Math.abs(s3.icicles[2].y + 2 * T - 13 * T) < 1e-9);
  }
}

console.log('\n34. Level 6 fuzz: random keys, clicks and slider drags for 250,000 ticks');
{
  let seed = 777;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = createGame(L6);
  let bad = 0, hintBad = 0, wins = 0, deaths = 0, bends = 0, state = inp(), why = '';
  for (let i = 0; i < 250000; i++) {
    if (i % 7 === 0) state = inp({ left: rnd() < 0.3, right: rnd() < 0.6, jump: rnd() < 0.3 });
    const o = g.objs.length ? g.objs[Math.floor(rnd() * g.objs.length)] : null;
    const before = g.stats.objects;
    const key = { jumpPressed: rnd() < 0.04, rec: rnd() < 0.005, fwd: rnd() < 0.01, rev: rnd() < 0.01, restart: rnd() < 0.00003, select: rnd() < 0.02, pick: o && rnd() < 0.01 ? { x: o.x + o.w / 2, y: o.y + o.h / 2 } : null };
    if (rnd() < 0.03) key.scrubTo = rnd();
    stepGame(g, Object.assign({}, state, key));
    if (g.stats.objects > before) bends++;
    if (g.events.some((e) => e.type === 'die')) deaths++;
    const p = g.player;
    try { if (typeof G.LEVELS[L6].hint(g) !== 'string') hintBad++; } catch (err) { hintBad++; }
    if (!isFinite(p.x) || !isFinite(p.y) || inSolid(g)) { bad++; why = why || 'player in solid at tick ' + i; }
    if (!g.scrub && G.hazardHit(g)) { bad++; why = why || 'alive in a hazard at tick ' + i; }
    for (const q of g.level.boxes) if (!isFinite(q.x) || !isFinite(q.y) || (q.h > 0.01 && G.overlapsSolid(g.level, q.x, q.y, q.w, q.h, q))) { bad++; why = why || q.kind + ' overlapping at tick ' + i; }
    for (const q of g.icicles) if (q.tape && q.state !== 'fall' && q.state !== 'shake' && q.state !== 'gone' && Math.abs(q.y - (q.home + q.cum[q.at] + q.H * q.melt / G.MELT)) > 1e-6) { bad++; why = why || 'icicle off its tape at tick ' + i + ' (' + q.state + ')'; }
    if (g.sel < -1 || g.sel >= g.objs.length || (g.scrub && g.objs[g.sel] !== g.scrub.o)) { bad++; why = why || 'stale selection at tick ' + i; }
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('nothing ever overlaps, icicles stay on their tapes, no NaN, the selection is never stale, the hint never throws', bad === 0 && hintBad === 0, bad + ' bad ticks, ' + hintBad + ' bad hints' + (why ? ': ' + why : ''));
  console.log('  info random play: ' + bends + ' bends, ' + deaths + ' deaths, cleared level 6 ' + wins + ' times');
}

console.log('\n35. Ghost mode and level 7 "Second Sight"');
const L7 = G.LEVELS.findIndex((l) => l.name === 'Second Sight');
const jumpR = (g, until) => { go(g, { right: true, jump: true, jumpPressed: true }, 1); go(g, { right: true, jump: true }, 120, until || ((s) => s.player.grounded)); };
const ghostDied = (g) => g.events.some((e) => e.type === 'ghostDie');
// Plays level 7 the intended way and stops after the named stage. cut: how many ticks before the break to end the first recording (1 is right).
function playL7(stopAt, cut) {
  cut = cut == null ? 1 : cut;
  const g = createGame(L7);
  const done = (name) => stopAt === name || !!g.diedBy;
  go(g, { ghost: true }, 1); if (done('ghost')) return g;
  go(g, { rec: true }, 1); if (done('rec')) return g;
  go(g, { right: true }, 400, () => g.icicles[0].state !== 'hang'); go(g, { left: true }, 20); go(g, null, 300, () => g.icicles[0].state === 'rest'); if (done('saw')) return g;
  go(g, { ghost: true }, 1); if (done('back')) return g;
  const c = g.clips[0];
  go(g, { clips: true }, 1);
  while (c.at > c.breakAt - cut) { go(g, { left: true }, 1); go(g, null, 1); }
  go(g, { fwd: true }, 1); go(g, { clips: true }, 1); if (done('cut')) return g;
  go(g, { fwd: true }, 1); go(g, null, 300, () => g.icicles[0].state === 'rest'); if (done('set')) return g;
  go(g, { right: true }, 200, (s) => s.player.x + 18 > g.icicles[0].x - 34); jumpR(g, (s) => s.player.grounded && Math.abs(feet(s) - g.icicles[0].y) < 1);
  go(g, { right: true }, 400, (s) => s.player.x > 19.2 * T); go(g, null, 10); if (done('across')) return g;
  go(g, { ghost: true }, 1); go(g, { rec: true }, 1);
  go(g, { right: true }, 400, () => g.icicles[1].state !== 'hang'); go(g, { left: true }, 20); go(g, null, 300, () => g.icicles[1].state === 'rest');
  go(g, { rec: true }, 1); go(g, { ghost: true }, 1); if (done('back2')) return g;
  go(g, { clips: true }, 1); go(g, { jumpPressed: true }, 1); go(g, { clips: true }, 1); if (done('picked')) return g;
  go(g, { fwd: true }, 1); go(g, null, 300, () => g.icicles[1].state === 'rest');
  go(g, { right: true }, 200, (s) => s.player.x + 18 > g.icicles[1].x - 34); jumpR(g, (s) => s.player.grounded && Math.abs(feet(s) - g.icicles[1].y) < 1); go(g, null, 6); if (done('onLift')) return g;
  go(g, { rev: true, right: true }, 1);
  go(g, { right: true }, 200, (s) => s.player.x > 23.5 * T && s.player.grounded);
  go(g, { right: true }, 300, (s) => s.won);
  return g;
}
{
  const g0 = createGame(L7);
  check('level 7 exists: a ghost level with two icicles and a sheet of thin ice, and F does nothing there', L7 === 6 && !!G.LEVELS[L7].ghost && g0.icicles.length === 2 && g0.level.ice[13][10] === 2 && (stepGame(g0, inp({ select: true })), !g0.scrub));
  go(g0, { rec: true }, 1);
  check('R in the present does not record: only the ghost can', !g0.ghost && !g0.rec && /Only your ghost/.test(g0.note.text));
  let g = playL7('ghost');
  const spawn = g.level.spawn.x;
  check('G sends out a ghost from where you stand; your body is remembered; nothing is recording yet', !!g.ghost && !g.ghost.rec && Math.abs(g.ghost.player.x - spawn) < 1e-9);
  go(g, { rec: true }, 1); const on = !!g.ghost.rec; go(g, null, 20); go(g, { rec: true }, 1);
  check('R starts and stops the recording; with nothing moving, nothing is kept', on && !g.ghost.rec && g.clips.length === 0 && /Nothing moved/.test(g.note.text));
  go(g, { right: true }, 400, () => !g.ghost);
  check('a ghost is mortal: walk it on under the icicle and the ghost ends, not you', !g.ghost && !g.diedBy && Math.abs(g.player.x - spawn) < 1e-9 && g.icicles[0].state === 'hang' && /got your ghost/.test(g.note.text));
  g = playL7('ghost');
  go(g, null, G.GHOST_TICKS + 5);
  check('the ghost fades after ten seconds', !g.ghost && Math.abs(g.player.x - spawn) < 1e-9);
  g = playL7('ghost');
  go(g, { right: true }, 400, () => g.icicles[0].state !== 'hang'); go(g, { left: true }, 20); go(g, null, 300, () => g.icicles[0].state === 'rest');
  const brokeForGhost = g.level.grid[13][10] === 0;
  go(g, { ghost: true }, 1);
  check('without R nothing is recorded, and what the ghost broke is whole again', brokeForGhost && g.clips.length === 0 && g.level.ice[13][10] === 2 && g.icicles[0].state === 'hang' && g.icicles[0].y === 3 * T);
  go(g, { fwd: true }, 1);
  check('with no recording E is refused', g.icicles[0].state === 'hang' && /No recording/.test(g.note.text));

  g = playL7('saw');
  const sawY = g.icicles[0].y, recording = !!g.ghost.rec;
  go(g, { ghost: true }, 1);
  const c = g.clips[0], info = G.clipInfo(c);
  check('record the fall and it is kept: the whole path, with the moment the ice broke marked', recording && g.clips.length === 1 && c.i === 0 && c.y0 === 3 * T && Math.abs(info.end - sawY) < 1e-9 && Math.abs(info.end + 2 * T - 16 * T) < 1e-9 && c.breakAt > 5 && c.breakAt < c.frames.length, c.frames.length + ' ticks, ice breaks at tick ' + c.breakAt);
  check('back in the present the icicle hangs and the sheet is whole', g.icicles[0].state === 'hang' && g.icicles[0].y === 3 * T && [6, 12, 18].every((k) => g.level.ice[13][k] === 2) && Math.abs(g.player.x - spawn) < 1e-9);

  // the recordings (M): a timeline you slide through
  const t0 = g.tick;
  go(g, { clips: true }, 1); const open = g.clipEdit && c.at === c.b; go(g, null, 20);
  const waits = g.tick <= t0 + 1;
  go(g, { left: true }, 1); go(g, null, 1);
  const stepped = c.at === c.frames.length - 1, yThen = G.clipInfo(c).y;
  go(g, { scrubTo: 0.5 }, 1);
  const half = c.at === Math.round(c.frames.length / 2) && G.clipInfo(c).y < yThen && G.clipInfo(c).y > 3 * T;
  go(g, { rev: true }, 1); const started = c.a === c.at;
  go(g, { scrubTo: 0 }, 1); go(g, { rev: true }, 1);
  check('M opens the recording and the game waits; A / D slide through it and the icicle is shown where it was then', open && waits && stepped && half && started && c.a === 0);
  while (c.at < c.breakAt - 1) { go(g, { right: true }, 1); go(g, null, 1); }
  go(g, { fwd: true }, 1); go(g, { clips: true }, 1);
  check('E ends the recording at the playhead: one tick before the break it stops just above the sheet', !g.clipEdit && c.b === c.breakAt - 1 && 13 * T - (3 * T + 2 * T + G.clipInfo(c).rise) > 0 && 13 * T - (3 * T + 2 * T + G.clipInfo(c).rise) < 17, 'stops ' + (13 * T - (5 * T + G.clipInfo(c).rise)).toFixed(1) + ' px above the ice');
  go(g, { rev: true }, 1);
  check('Q on an icicle that is still hanging is refused', g.icicles[0].state === 'hang' && /still hanging/.test(g.note.text));
  go(g, { fwd: true }, 1); const playing = g.icicles[0].state === 'play'; go(g, null, 300, () => g.icicles[0].state !== 'play');
  const wobble = g.icicles[0].state === 'shake';
  go(g, null, 300, () => g.icicles[0].state === 'rest');
  check('E plays it on the real icicle: it stops short, wobbles, and settles on the sheet without breaking it', playing && wobble && Math.abs(g.icicles[0].y + 2 * T - 13 * T) < 1e-9 && [6, 12, 18].every((k) => g.level.ice[13][k] === 2));
  for (const cut of [0, 3]) {
    const q = playL7('set', cut);
    check(cut === 0 ? 'played to the break itself, it breaks the sheet again' : 'ended three ticks early, it falls too far and breaks the sheet again', q.level.grid[13][10] === 0 && Math.abs(q.icicles[0].y + 2 * T - 16 * T) < 1e-9 && /T to go back/.test(G.LEVELS[L7].hint(q)));
  }

  // the route
  let wins = 0, first = null;
  for (let i = 0; i < 2; i++) { const q = playL7(''); if (q.won && !q.diedBy) { wins++; first = first || q; } }
  check('the intended route clears it', wins === 2, first ? 'in ' + (first.clearTicks * C.DT).toFixed(1) + ' s' : '');
  { let bad = 0; for (const st of ['ghost', 'rec', 'saw', 'back', 'cut', 'set', 'across', 'back2', 'picked', 'onLift', '']) { const q = playL7(st); try { if (typeof G.LEVELS[L7].hint(q) !== 'string') bad++; } catch (e) { bad++; } if (q.diedBy) bad++; }
    check('every stage of the route is reached alive, and the hint never throws', bad === 0, bad + ' bad stages'); }
  g = playL7('back2');
  check('the second outing adds a second recording, and the first is still there', g.clips.length === 2 && g.clips[1].i === 1 && g.clips[1].breakAt === -1 && Math.abs(G.clipInfo(g.clips[1]).rise - 8 * T) < 1e-9 && g.icicles[1].state === 'hang');
  g = playL7('onLift');
  go(g, { rev: true }, 1);
  let top = feet(g), badTicks = 0;
  for (let i = 0; i < 300; i++) { go(g, null, 1); top = Math.min(top, feet(g)); if (inSolid(g) || g.diedBy) badTicks++; }
  check('ride the lift hands off: the roof stops it, it wobbles and brings you back down unharmed', badTicks === 0 && top < 5 * T && g.icicles[1].state === 'rest' && Math.abs(feet(g) - 11 * T) < 1e-9, 'rode up to feet y=' + top.toFixed(0));

  // no way round
  let over = 0, tried = 0;
  for (let back = 0; back <= 30; back += 5) for (let jt = 0; jt <= 90; jt += 3) {
    const q = createGame(L7), hammer = q.icicles[0];
    go(q, { right: true }, 60, (s) => s.player.x > 4.4 * T - back); go(q, null, 4);
    go(q, { right: true }, 300, () => hammer.state !== 'hang');
    go(q, { right: true }, jt); go(q, { right: true, jump: true, jumpPressed: true }, 1); go(q, { right: true, jump: true }, 40);
    go(q, { right: true }, 200, (s) => !!s.diedBy || s.player.x > 19 * T);
    tried++; if (!q.diedBy && q.player.x > 19 * T) over++;
  }
  check('the thin ice cannot be sprinted or sprint-jumped before the icicle breaks it', over === 0, over + ' of ' + tried + ' attempts crossed');
  let r = bestJump(() => { const q = playL7('across'); q.icicles[1].near = true; go(q, { right: true }, 300, (s) => s.player.x > 20.5 * T); return q; }, [0, 4, 8, 12], (q) => q.player.x > 23 * T);
  const fromFloor = r;
  r = bestJump(() => { const q = playL7('across'); go(q, { right: true }, 300, () => q.icicles[1].state !== 'hang'); go(q, { left: true }, 20); go(q, null, 200, () => q.icicles[1].state === 'rest'); go(q, { right: true }, 200, (s) => s.player.x + 18 > q.icicles[1].x - 34); jumpR(q, (s) => s.player.grounded && Math.abs(feet(s) - q.icicles[1].y) < 1); go(q, null, 6); return q; }, [0, 1, 2, 3, 4], (q) => q.player.x > 23 * T);
  check('the tunnel (floor at y=210) is out of reach from the floor and from the fallen icicle: it has to lift you', fromFloor.got === 0 && r.got === 0 && r.best > 7 * T + 10, 'best jump: feet y=' + fromFloor.best.toFixed(0) + ' from the floor, ' + r.best.toFixed(0) + ' from the icicle');

  // dying keeps the recordings
  g = playL7('cut');
  go(g, { right: true }, 400, (s) => !!s.diedBy);
  check('die yourself and the level is rebuilt, but the recording and its edit are kept', !!g.diedBy && g.clips.length === 1 && g.clips[0].b === g.clips[0].breakAt - 1 && g.icicles[0].state === 'hang');
}

console.log('\n36. Level 7 fuzz: random keys for 150,000 ticks');
{
  let seed = 9090;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = createGame(L7);
  let bad = 0, hintBad = 0, wins = 0, ghosts = 0, plays = 0, recs = 0, state = inp(), why = '';
  for (let i = 0; i < 150000; i++) {
    if (i % 7 === 0) state = inp({ left: rnd() < 0.3, right: rnd() < 0.6, jump: rnd() < 0.3 });
    const before = g.stats.objects, was = !!g.ghost, had = g.clips.length;
    const key = { jumpPressed: rnd() < 0.05, ghost: rnd() < 0.004, rec: rnd() < 0.02, clips: rnd() < 0.004, fwd: rnd() < 0.01, rev: rnd() < 0.01, select: rnd() < 0.005, restart: rnd() < 0.00003 };
    if (rnd() < 0.01) key.scrubTo = rnd();
    stepGame(g, Object.assign({}, state, key));
    if (g.stats.objects > before) plays++;
    if (g.ghost && !was) ghosts++;
    if (g.clips.length > had) recs++;
    const p = g.player;
    try { if (typeof G.LEVELS[L7].hint(g) !== 'string') hintBad++; } catch (err) { hintBad++; }
    if (!isFinite(p.x) || !isFinite(p.y) || inSolid(g)) { bad++; why = why || 'player in solid at tick ' + i; }
    if (G.hazardHit(g)) { bad++; why = why || 'alive in a hazard at tick ' + i; }
    for (const q of g.icicles) if (!isFinite(q.y) || G.overlapsSolid(g.level, q.x, q.y, q.w, q.h, q) || q.y < q.home - 1e-6) { bad++; why = why || 'icicle overlapping at tick ' + i; }
    if (g.clip < 0 || (g.clips.length && g.clip >= g.clips.length)) { bad++; why = why || 'bad clip index at tick ' + i; }
    for (const c of g.clips) if (c.a < 0 || c.b > c.frames.length || c.b - c.a < 1 || c.at < 0 || c.at > c.frames.length) { bad++; why = why || 'bad trim at tick ' + i; }
    if (g.won) { wins++; stepGame(g, inp({ restart: true })); }
  }
  check('nothing ever overlaps, no NaN, recordings and edits stay valid, the hint never throws', bad === 0 && hintBad === 0, bad + ' bad ticks, ' + hintBad + ' bad hints' + (why ? ': ' + why : ''));
  console.log('  info random play: ' + ghosts + ' ghosts, ' + recs + ' new recordings, ' + plays + ' played, cleared level 7 ' + wins + ' times');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
