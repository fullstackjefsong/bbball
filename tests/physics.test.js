import test from 'node:test';
import assert from 'node:assert/strict';
import { COURT, SPEED_LEVELS, DEFAULT_POINT_PAUSE, createMatch, stepMatch, skipPointPause, resetRally, predictLanding, computerInput } from '../physics.js';

const idle = { left: false, right: false, jump: false };
const right = { ...idle, right: true };
function rally(mode = 'duo') {
  const state = createMatch({ mode });
  state.phase = 'rally';
  state.ball = { x: 200, y: 60, vx: 0, vy: 0 };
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
    state.phase = 'serve'; state.timer = 100;
    stepMatch(state, [right, idle]);
  }
  assert.equal(state.players[0].x, COURT.netX - COURT.netWidth / 2 - COURT.playerRadius);
  assert.equal(state.players[0].y, COURT.ground);
  assert.equal(state.players[0].grounded, true);
});

test('jump rises at least 90 units in 100ms, clears the net, and lands within 720ms', () => {
  const state = createMatch({ mode: 'duo' });
  state.timer = 100;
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

test('held jump retriggers only after landing with the faster vertical motion', () => {
  const state = createMatch({ mode: 'duo' });
  state.timer = 100;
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
  state.ball = { x: 300, y: 490, vx: 0, vy: 600 };
  const events = stepMatch(state);
  assert.ok(events.some(e => e.type === 'hit' && e.side === 0));
  assert.ok(state.ball.vy < 0);
  assert.ok(Math.abs(state.ball.vx) < 1e-6);
  state.ball = { x: 350, y: 504, vx: 0, vy: 600 };
  stepMatch(state);
  assert.ok(state.ball.vx > 0);
  assert.ok(state.ball.vy < 0);
});

test('moving and jumping transfer momentum without unbounded spike velocity', () => {
  const state = rally();
  state.ball = { x: 335, y: 499, vx: -200, vy: 750 };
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

test('serve cue fires only when countdown releases the ball', () => {
  const state = createMatch({ mode: 'duo' });
  state.timer = COURT.step * 1.5;
  assert.equal(stepMatch(state).filter(e => e.type === 'serve').length, 0);
  assert.equal(stepMatch(state).filter(e => e.type === 'serve').length, 1);
  assert.equal(stepMatch(state).filter(e => e.type === 'serve').length, 0);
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
  assert.equal(state.ball.x, 910);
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

test('match requires 11 points and a two-point lead; game over freezes scoring', () => {
  const state = rally();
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

test('long CPU simulation remains finite and produces actual rallies', () => {
  const state = createMatch({ mode: 'duo', difficulty: 'normal' });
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
    const state = createMatch({ mode: 'duo', speed });
    state.timer = 100;
    const start = state.players[0].x;
    for (let i = 0; i < 24; i++) stepMatch(state, [right, idle]);
    return state.players[0].x - start;
  };
  assert.ok(Math.abs(distance(1) - COURT.speed * 0.2) < 1);
  assert.ok(Math.abs(distance(1.3) / distance(1) - 1.3) < 0.01);
  assert.equal(distance(5), distance(SPEED_LEVELS.at(-1)));
  assert.equal(distance(Number.NaN), distance(1));
});
