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

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
