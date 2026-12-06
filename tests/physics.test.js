import test from 'node:test';
import assert from 'node:assert/strict';
import { COURT, SPEED_LEVELS, DEFAULT_POINT_PAUSE, SECRET, SERVE, createMatch, stepMatch, skipPointPause, resetRally, predictLanding, computerInput } from '../physics.js';

const idle = { left: false, right: false, jump: false };
const right = { ...idle, right: true };
function rally(mode = 'duo') {
  const state = createMatch({ mode });
  state.phase = 'rally';
  state.ball = { x: 200, y: 60, vx: 0, vy: 0 };
  return state;
}
// Right beaver holds the serve, so the left beaver can move freely without a live ball.
function receiving(options = {}) {
  const state = createMatch({ mode: 'duo', ...options });
  resetRally(state, 1);
  state.timer = 100;
  return state;
}

test('movement is immediate, bounded to own half, and jump returns to sand', () => {
  const state = rally();
  stepMatch(state, [right, idle]);
  assert.ok(Math.abs(state.players[0].x - (300 + COURT.speed * COURT.step)) < 1e-6);
  stepMatch(state, [{ ...right, jump: true }, idle]);
  assert.ok(state.players[0].y < COURT.ground);
  assert.ok(state.players[0].vy < 0);
  for (let i = 0; i < 160; i++) {
    state.phase = 'serve'; state.server = 1; state.timer = 100;
    stepMatch(state, [right, idle]);
  }
  assert.equal(state.players[0].x, COURT.netX - COURT.netWidth / 2 - COURT.playerRadius);
  assert.equal(state.players[0].y, COURT.ground);
  assert.equal(state.players[0].grounded, true);
});

test('jump rises at least 90 units in 100ms, clears the net, and lands within 720ms', () => {
  const state = receiving();
  const events = [];
  let maximumRise = 0;
  let apexTime = 0;
  let landingTime = 0;
  for (let i = 0; i < 100; i++) {
    events.push(...stepMatch(state, [i === 0 ? { ...idle, jump: true } : idle, idle]));
    const rise = COURT.ground - state.players[0].y;
    if (rise > maximumRise) { maximumRise = rise; apexTime = (i + 1) * COURT.step; }
    if (i === 11) assert.ok(rise >= 90, `Jump rose only ${rise} in 100ms.`);
    if (i > 0 && state.players[0].grounded) { landingTime = (i + 1) * COURT.step; break; }
  }
  assert.ok(maximumRise >= 185 && maximumRise <= 205, `Jump reach changed: ${maximumRise}.`);
  assert.ok(apexTime >= 0.32 && apexTime <= 0.37, `Apex was ${apexTime}s.`);
  assert.ok(landingTime > 0.64 && landingTime <= 0.72, `Air time was ${landingTime}s.`);
  assert.equal(events.filter(e => e.type === 'jump').length, 1);
  assert.equal(events.filter(e => e.type === 'land').length, 1);
});

test('a jump tapped just before landing is buffered and fires on touchdown; an early tap does not', () => {
  const landAfterTap = msBeforeLanding => {
    const state = receiving();
    stepMatch(state, [{ ...idle, jump: true }, idle]);
    // Flight from the first jump lasts ~0.7s; find the touchdown step, then replay with a one-step tap before it.
    const probe = structuredClone(state);
    let steps = 0;
    while (!probe.players[0].grounded) { stepMatch(probe, [idle, idle]); steps++; }
    const tapAt = steps - Math.round(msBeforeLanding / 1000 / COURT.step);
    let jumps = 0;
    for (let i = 0; i < steps + 3; i++) {
      for (const e of stepMatch(state, [i === tapAt ? { ...idle, jump: true } : idle, idle])) if (e.type === 'jump') jumps++;
    }
    return jumps;
  };
  assert.equal(landAfterTap(60), 1);
  assert.equal(landAfterTap(250), 0);
});

test('held jump retriggers only after landing with the faster vertical motion', () => {
  const state = receiving();
  let jumps = 0;
  let landings = 0;
  for (let i = 0; i < 95; i++) {
    for (const event of stepMatch(state, [{ ...idle, jump: true }, idle])) {
      if (event.type === 'jump') { jumps++; assert.equal(jumps, landings + 1); }
      if (event.type === 'land') landings++;
    }
  }
  assert.equal(jumps, 2);
  assert.equal(landings, 1);
});

test('center dome contact sends ball upwards; shoulder contact directs it across', () => {
  const state = rally();
  const reach = COURT.playerRadius + COURT.ballRadius;
  state.ball = { x: 300, y: COURT.ground - reach + 2, vx: 0, vy: 600 };
  const events = stepMatch(state);
  assert.ok(events.some(e => e.type === 'hit' && e.side === 0));
  assert.ok(state.ball.vy < 0);
  assert.ok(Math.abs(state.ball.vx) < 1e-6);
  state.ball = { x: 300 + reach * 0.55, y: COURT.ground - reach * 0.83 + 2, vx: 0, vy: 600 };
  stepMatch(state);
  assert.ok(state.ball.vx > 0);
  assert.ok(state.ball.vy < 0);
});

test('moving and jumping transfer momentum without unbounded spike velocity', () => {
  const state = rally();
  const reach = COURT.playerRadius + COURT.ballRadius;
  state.ball = { x: 300 + reach * 0.3, y: COURT.ground - reach * 0.85, vx: -200, vy: 750 };
  stepMatch(state, [{ ...right, jump: true }, idle]);
  assert.ok(state.ball.vy < 0);
  assert.ok(state.ball.vx > 0);
  assert.ok(Math.hypot(state.ball.vx, state.ball.vy) <= COURT.maxBallSpeed + 12);
});

test('high-speed ball cannot tunnel through net sides or top', () => {
  const state = rally();
  state.ball = { x: 570, y: 450, vx: COURT.maxBallSpeed, vy: 0 };
  stepMatch(state);
  assert.ok(state.ball.x <= COURT.netX - COURT.netWidth / 2 - COURT.ballRadius);
  assert.ok(state.ball.vx < 0);
  state.ball = { x: 600, y: 373, vx: 0, vy: COURT.maxBallSpeed };
  stepMatch(state);
  assert.ok(state.ball.y < COURT.netTop - COURT.ballRadius);
  assert.ok(state.ball.vy < 0);
});

test('successful crossing emits one return, whereas net contact emits failure feedback', () => {
  const state = rally();
  state.pendingReturn = 0;
  state.ball = { x: 595, y: 300, vx: 900, vy: 0 };
  const events = stepMatch(state);
  assert.equal(events.filter(e => e.type === 'return' && e.side === 0).length, 1);
  assert.equal(stepMatch(state).filter(e => e.type === 'return').length, 0);
  state.pendingReturn = 0;
  state.ball = { x: 570, y: 450, vx: 1120, vy: 0 };
  const failed = stepMatch(state);
  assert.equal(failed.filter(e => e.type === 'net').length, 1);
  assert.equal(failed.filter(e => e.type === 'return').length, 0);
  assert.equal(stepMatch(state).filter(e => e.type === 'net').length, 0);
});

test('serve ball rests on the front of the server\'s head; a key press tosses it straight up, then it falls back and carries toward the net', () => {
  const state = createMatch({ mode: 'duo' });
  const p = state.players[0];
  const reach = COURT.playerRadius + COURT.ballRadius;
  const restX = p.x + SERVE.offset * reach;
  const restY = p.y - Math.sqrt(reach * reach - (SERVE.offset * reach) ** 2) - 1;
  for (let i = 0; i < 120; i++) assert.equal(stepMatch(state, [idle, right]).filter(e => e.type === 'serve').length, 0);
  assert.equal(state.phase, 'serve', 'No timer drop while the server is deciding.');
  assert.deepEqual([state.ball.x, state.ball.y, state.ball.vy], [restX, restY, 0]);
  assert.notEqual(state.players[1].x, 900, 'The receiver can reposition during the serve.');
  assert.equal(stepMatch(state, [{ ...idle, jump: true }, idle]).filter(e => e.type === 'serve').length, 1);
  assert.equal(state.phase, 'rally');
  let apex = state.ball.y;
  let touched = false;
  for (let i = 0; i < 240 && !touched; i++) {
    touched = stepMatch(state, [{ ...idle, jump: true }, idle]).some(e => e.type === 'hit');
    if (!touched) {
      assert.equal(state.ball.x, restX, 'The toss goes straight up and down.');
      apex = Math.min(apex, state.ball.y);
    }
    if (i === 119) assert.equal(p.grounded, true, 'Holding the toss key must not launch the server into the ball.');
  }
  assert.ok(restY - apex > 250, `Toss only rose ${restY - apex}.`);
  assert.ok(touched, 'The tossed ball drops back onto the server.');
  assert.ok(state.ball.vx > 300 && state.ball.vy < 0, 'The serve contact sends the ball up and toward the net.');

  const held = createMatch({ mode: 'duo' });
  for (let i = 0; i < 120; i++) stepMatch(held, [right, idle]);
  assert.equal(held.phase, 'serve', 'A key still held from the last point must be released before tossing.');
  stepMatch(held, [idle, idle]);
  stepMatch(held, [right, idle]);
  assert.equal(held.phase, 'rally');

  const auto = createMatch({ mode: 'duo' });
  for (let i = 0; i < Math.ceil(SERVE.autoToss / COURT.step) + 1; i++) stepMatch(auto);
  assert.equal(auto.phase, 'rally', 'An idle server auto-tosses.');
  const cpu = createMatch({ mode: 'solo' });
  resetRally(cpu, 1);
  for (let i = 0; i < Math.ceil(SERVE.cpuToss / COURT.step) + 1; i++) stepMatch(cpu);
  assert.equal(cpu.phase, 'rally', 'The CPU tosses on its own.');
});

test('walls and ceiling bounce inward', () => {
  const state = rally();
  state.ball = { x: 20, y: 20, vx: -600, vy: -600 };
  stepMatch(state);
  assert.ok(state.ball.vx > 0 && state.ball.vy > 0);
  assert.ok(state.ball.x >= COURT.ballRadius && state.ball.y >= COURT.ballRadius);
});

test('sand awards exactly one point and winning side serves next', () => {
  const state = rally();
  state.ball = { x: 100, y: 560, vx: 0, vy: 500 };
  const events = stepMatch(state);
  assert.deepEqual(state.scores, [0, 1]);
  assert.equal(events.filter(e => e.type === 'point').length, 1);
  assert.equal(state.phase, 'point');
  for (let i = 0; i < 100; i++) stepMatch(state);
  assert.deepEqual(state.scores, [0, 1]);
  for (let i = 0; i < Math.ceil(state.pointPause / COURT.step); i++) stepMatch(state);
  assert.equal(state.server, 1);
  assert.equal(state.phase, 'serve');
  assert.ok(state.ball.x < state.players[1].x && state.players[1].x - state.ball.x < COURT.playerRadius,
    'The next serve rests on the front of the scorer\'s head.');
});

test('point banter holds for the configured pause; any control press skips it immediately', () => {
  const state = rally();
  assert.equal(state.pointPause, DEFAULT_POINT_PAUSE);
  state.ball = { x: 100, y: 560, vx: 0, vy: 500 };
  stepMatch(state);
  assert.equal(state.phase, 'point');
  const untouched = structuredClone(state);
  for (let i = 0; i < Math.ceil((DEFAULT_POINT_PAUSE - 0.1) / COURT.step); i++) stepMatch(untouched);
  assert.equal(untouched.phase, 'point', 'Banter should stay readable for the full default pause.');
  assert.equal(skipPointPause(state), true, 'A press right after the point must dismiss the banter.');
  stepMatch(state);
  assert.equal(state.phase, 'serve');
  assert.equal(skipPointPause(state), false, 'Skipping is a no-op outside the point pause.');

  const quick = createMatch({ mode: 'duo', pointPause: 3 });
  quick.phase = 'rally'; quick.ball = { x: 1100, y: 560, vx: 0, vy: 500 };
  stepMatch(quick);
  for (let i = 0; i < Math.ceil(3 / COURT.step) + 1; i++) stepMatch(quick);
  assert.equal(quick.phase, 'serve');
});

test('11-point match requires a two-point lead; game over freezes scoring', () => {
  const state = createMatch({ mode: 'duo', winScore: 11 });
  state.phase = 'rally';
  state.scores = [10, 10];
  state.ball = { x: 1100, y: 560, vx: 0, vy: 500 };
  stepMatch(state);
  assert.equal(state.phase, 'point');
  resetRally(state, 0); state.phase = 'rally';
  state.ball = { x: 1100, y: 560, vx: 0, vy: 500 };
  const event = stepMatch(state).find(e => e.type === 'point');
  assert.equal(event.matchOver, true);
  assert.equal(state.winner, 0);
  assert.deepEqual(state.scores, [12, 10]);
  stepMatch(state);
  assert.deepEqual(state.scores, [12, 10]);
});

test('short matches default to first to 5 and end without a two-point lead', () => {
  const scoreRight = state => { state.phase = 'rally'; state.ball = { x: 1100, y: 560, vx: 0, vy: 500 }; return stepMatch(state).find(e => e.type === 'point'); };
  const five = createMatch({ mode: 'duo' });
  assert.equal(five.winScore, 5);
  five.scores = [4, 4];
  assert.equal(scoreRight(five).matchOver, true);
  assert.deepEqual(five.scores, [5, 4]);
  const three = createMatch({ mode: 'duo', winScore: 3 });
  three.scores = [1, 2];
  assert.equal(scoreRight(three).matchOver, false);
  assert.equal(scoreRight(three).matchOver, true);
  assert.equal(createMatch({ winScore: 7 }).winScore, 5);
});

test('three quick jump taps arm the secret move and the next touch sends a randomized path', () => {
  const run = (secretMove, gap) => {
    let seed = 1;
    const state = receiving({ secretMove, random: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
    const events = [];
    for (let tap = 0; tap < 3; tap++) {
      events.push(...stepMatch(state, [{ ...idle, jump: true }, idle]));
      for (let i = 0; i < gap; i++) events.push(...stepMatch(state, [idle, idle]));
    }
    const armed = state.players[0].armedUntil >= state.clock;
    state.phase = 'rally';
    state.players[0].grounded = true; state.players[0].y = COURT.ground;
    state.ball = { x: state.players[0].x, y: COURT.ground - 100, vx: 0, vy: 400 };
    for (let i = 0; i < 12; i++) events.push(...stepMatch(state, [idle, idle]));
    const afterHit = { ...state.ball };
    for (let i = 0; i < 40; i++) stepMatch(state, [idle, idle]);
    return { events, armed, afterHit, ball: state.ball };
  };
  const fast = run(true, 10);
  assert.equal(fast.armed, true);
  assert.ok(fast.events.some(e => e.type === 'charge' && e.side === 0));
  assert.ok(fast.events.some(e => e.type === 'secret' && e.side === 0));
  assert.ok(fast.afterHit.knuckle, 'Ball should be on a knuckle path after the secret hit.');
  const plain = run(false, 10);
  assert.equal(plain.armed, false);
  assert.ok(!plain.events.some(e => e.type === 'secret' || e.type === 'charge'));
  assert.ok(!plain.afterHit.knuckle);
  assert.notDeepEqual({ x: fast.ball.x, y: fast.ball.y }, { x: plain.ball.x, y: plain.ball.y });
  const slow = run(true, Math.ceil(SECRET.window / COURT.step));
  assert.equal(slow.armed, false, 'Taps spread past the window must not arm the move.');
  assert.ok(Math.hypot(fast.ball.vx, fast.ball.vy) <= COURT.maxBallSpeed + 1e-6);
});

test('held jump and CPU input never arm the secret move', () => {
  const held = receiving();
  for (let i = 0; i < 120; i++) stepMatch(held, [{ ...idle, jump: true }, idle]);
  assert.equal(held.players[0].armedUntil, -1);
  const solo = createMatch({ mode: 'solo' });
  solo.timer = 100;
  for (let i = 0; i < 30; i++) stepMatch(solo, [idle, { ...idle, jump: i % 4 === 0 }]);
  assert.equal(solo.players[1].armedUntil, -1);
});

test('fixed-step outcomes do not depend on rendering size or cadence', () => {
  const a = rally();
  const b = rally();
  for (let frame = 0; frame < 60; frame++) {
    for (let sub = 0; sub < 2; sub++) stepMatch(a, [right, idle]);
  }
  for (let frame = 0; frame < 30; frame++) {
    for (let sub = 0; sub < 4; sub++) stepMatch(b, [right, idle]);
  }
  assert.deepEqual(a, b);
});

test('AI anticipates incoming ball and respects physical movement limits', () => {
  const state = rally('solo');
  state.ball = { x: 750, y: 300, vx: 120, vy: 100 };
  const input = computerInput(state);
  assert.equal(input.left, true);
  const before = state.players[1].x;
  stepMatch(state, [idle, right]);
  assert.ok(state.players[1].x < before);
  assert.ok(Math.abs(state.players[1].x - before) <= COURT.speed * COURT.step + 1e-6);
  const landing = predictLanding({ x: 1160, y: 100, vx: 600, vy: -100 });
  assert.ok(landing >= COURT.ballRadius && landing <= COURT.width - COURT.ballRadius);
});

test('CPU levels 1-2 sometimes whiff an incoming ball; level 3+ always plays it; old names map to levels', () => {
  const touches = (difficulty, roll) => {
    const state = createMatch({ mode: 'solo', difficulty, secretMove: false, random: () => roll });
    state.phase = 'rally';
    state.ball = { x: 450, y: 250, vx: 300, vy: -200 };
    let hit = false;
    for (let i = 0; i < 400 && state.phase === 'rally'; i++) {
      if (stepMatch(state, [idle, idle]).some(e => e.type === 'hit' && e.side === 1)) hit = true;
    }
    return hit;
  };
  assert.equal(touches(1, 0), false, 'Baby Beaver should whiff on a low roll.');
  assert.equal(touches(1, 0.99), true);
  assert.equal(touches(2, 0.1), false);
  assert.equal(touches(3, 0), true);
  assert.equal(touches(5, 0), true);
  assert.deepEqual(['easy', 'normal', 'hard', 'bogus', 5].map(d => createMatch({ difficulty: d }).difficulty), [2, 3, 4, 3, 5]);
});

test('long CPU simulation remains finite and produces actual rallies', () => {
  const state = createMatch({ mode: 'duo', difficulty: 'normal', secretMove: false });
  let hits = 0;
  let crossings = 0;
  let lastSide = 0;
  let longestRally = 0;
  for (let i = 0; i < 18000 && state.phase !== 'over'; i++) {
    const cpu = computerInput(state);
    const mirror = {
      ...state,
      players: [state.players[1], { ...state.players[0], x: COURT.width - state.players[0].x }],
      ball: { ...state.ball, x: COURT.width - state.ball.x, vx: -state.ball.vx },
    };
    const leftCPU = computerInput(mirror);
    const events = stepMatch(state, [{ left: leftCPU.right, right: leftCPU.left, jump: leftCPU.jump }, cpu]);
    hits += events.filter(e => e.type === 'hit').length;
    if (state.phase === 'rally') {
      const side = state.ball.x > COURT.netX ? 1 : 0;
      if (side !== lastSide) { crossings++; lastSide = side; }
      longestRally = Math.max(longestRally, state.rallyTime);
    }
    assert.ok(Number.isFinite(state.ball.x) && Number.isFinite(state.ball.y));
    assert.ok(state.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
    assert.ok(state.ball.x >= COURT.ballRadius - 0.1 && state.ball.x <= COURT.width - COURT.ballRadius + 0.1);
  }
  assert.ok(hits >= 10, `Expected playable rallies; got ${hits} contacts.`);
  assert.ok(crossings >= 5, `Expected returns across the net; got ${crossings}.`);
  assert.ok(longestRally >= 3, `Expected a sustained rally; longest was ${longestRally}s.`);
});

test('run speed setting scales horizontal movement and is clamped to the offered levels', () => {
  const distance = speed => {
    const state = receiving({ speed });
    const start = state.players[0].x;
    for (let i = 0; i < 24; i++) stepMatch(state, [right, idle]);
    return state.players[0].x - start;
  };
  assert.ok(Math.abs(distance(1) - COURT.speed * 0.2) < 1);
  assert.ok(Math.abs(distance(1.3) / distance(1) - 1.3) < 0.01);
  assert.equal(distance(5), distance(SPEED_LEVELS.at(-1)));
  assert.equal(distance(Number.NaN), distance(1));
});
