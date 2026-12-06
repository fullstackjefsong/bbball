export const COURT = Object.freeze({
  width: 1200, height: 700, ground: 580,
  netX: 600, netTop: 395, netWidth: 14,
  playerRadius: 48, ballRadius: 18,
  speed: 460, jump: 1150, gravity: 3200, ballGravity: 1080,
  maxBallSpeed: 1240, step: 1 / 120,
});

// Serve: the ball rests on the front of the server's head until a fresh key press (or the auto-toss timer)
// tosses it straight up. `offset` (fraction of the contact distance, toward the net) makes it fall back onto
// the front of the dome, so the serve carries over the net like a real one.
export const SERVE = Object.freeze({ toss: 860, offset: 0.36, minHold: 0.3, autoToss: 4, cpuToss: 0.9 });

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const neutral = () => ({ left: false, right: false, jump: false });

export const SPEED_LEVELS = Object.freeze([0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2]);
export const POINT_PAUSE_LEVELS = Object.freeze([3, 6, 10]);
export const DEFAULT_POINT_PAUSE = 6;
export const WIN_SCORES = Object.freeze([3, 5, 11]);
export const DEFAULT_WIN_SCORE = 5;
// Secret "Knuckle-Beaver": tap jump 3 times within `window` seconds, then touch the ball while still armed.
export const SECRET = Object.freeze({ taps: 3, window: 0.6, armed: 1, duration: 1.3, wobble: 1700 });
// A jump tapped slightly before landing still fires on touchdown instead of being swallowed.
export const JUMP_BUFFER = 0.1;

export const winByTwo = winScore => winScore >= 11;

// CPU levels 1 (Baby Beaver) to 5 (Hardcore Beaver). `whiff` is the chance the CPU misjudges an incoming
// ball and lets it drop; `error` is random aim slop. Levels 3 and 4 match the old Normal and Spicy AI.
export const CPU_LEVELS = Object.freeze([1, 2, 3, 4, 5]);
export const DEFAULT_CPU_LEVEL = 3;
const CPU_TUNING = {
  1: { dead: 34, bias: 20, jumpY: 470, whiff: 0.4, error: 34 },
  2: { dead: 24, bias: 26, jumpY: 440, whiff: 0.2, error: 20 },
  3: { dead: 12, bias: 36, jumpY: 405, whiff: 0, error: 0 },
  4: { dead: 5, bias: 44, jumpY: 360, whiff: 0, error: 0 },
  5: { dead: 3, bias: 46, jumpY: 340, whiff: 0, error: 0 },
};
const LEGACY_DIFFICULTY = { easy: 2, normal: 3, hard: 4 };
export const cpuLevel = value => CPU_LEVELS.includes(value) ? value : LEGACY_DIFFICULTY[value] ?? DEFAULT_CPU_LEVEL;

export function createMatch({ mode = 'solo', difficulty = DEFAULT_CPU_LEVEL, speed = 1, pointPause = DEFAULT_POINT_PAUSE,
  winScore = DEFAULT_WIN_SCORE, secretMove = true, random = Math.random } = {}) {
  const scale = Number.isFinite(speed) ? clamp(speed, SPEED_LEVELS[0], SPEED_LEVELS.at(-1)) : 1;
  const state = {
    mode, difficulty: cpuLevel(difficulty), moveSpeed: COURT.speed * scale, players: [], ball: {}, scores: [0, 0],
    pointPause: Number.isFinite(pointPause) ? clamp(pointPause, 1, 15) : DEFAULT_POINT_PAUSE,
    winScore: WIN_SCORES.includes(winScore) ? winScore : DEFAULT_WIN_SCORE,
    secretMove: secretMove !== false, clock: 0,
    phase: 'serve', timer: 0, server: 0, winner: null,
    rallyTime: 0, lastHit: null, pendingReturn: null, hitCount: 0,
  };
  // Non-enumerable so match state stays plain, cloneable data.
  Object.defineProperty(state, 'random', { value: random, writable: true });
  resetRally(state, 0);
  return state;
}

export function resetRally(state, server) {
  state.server = server;
  state.players = [300, 900].map(x => ({
    x, y: COURT.ground, vx: 0, vy: 0, grounded: true, jumpHeld: false, jumpLock: false, taps: [], armedUntil: -1,
    jumpDown: false, jumpBuffer: 0,
  }));
  state.ball = { x: 0, y: 0, vx: 0, vy: 0 };
  holdServeBall(state);
  state.phase = 'serve';
  state.timer = state.mode === 'solo' && server === 1 ? SERVE.cpuToss : SERVE.autoToss;
  state.serveHeld = 0;
  state.serveReady = false;
  state.rallyTime = 0;
  state.lastHit = null;
  state.pendingReturn = null;
  state.hitCount = 0;
}

function holdServeBall(state) {
  const p = state.players[state.server];
  const reach = COURT.playerRadius + COURT.ballRadius;
  const dx = (state.server === 0 ? 1 : -1) * SERVE.offset * reach;
  Object.assign(state.ball, { x: p.x + dx, y: p.y - Math.sqrt(reach * reach - dx * dx) - 1, vx: 0, vy: 0 });
}

function tossServe(state, input) {
  const side = state.server;
  state.ball.vx = 0;
  state.ball.vy = -SERVE.toss;
  // The press that tossed the ball must not also launch the server into it.
  if (input.jump) state.players[side].jumpLock = true;
  state.phase = 'rally';
}

function movePlayer(player, side, input, dt, events, speed = COURT.speed) {
  player.vx = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * speed;
  if (!input.jump) player.jumpLock = false;
  player.jumpBuffer = Math.max(0, (player.jumpBuffer ?? 0) - dt);
  if ((input.jump || player.jumpBuffer > 0) && player.grounded && !player.jumpLock) {
    player.vy = -COURT.jump;
    player.grounded = false;
    player.jumpBuffer = 0;
    events.push({ type: 'jump', side });
  }
  const min = side === 0 ? COURT.playerRadius : COURT.netX + COURT.netWidth / 2 + COURT.playerRadius;
  const max = side === 0 ? COURT.netX - COURT.netWidth / 2 - COURT.playerRadius : COURT.width - COURT.playerRadius;
  const nextX = player.x + player.vx * dt;
  player.x = clamp(nextX, min, max);
  if (nextX !== player.x) player.vx = 0;
  if (!player.grounded) {
    player.vy += COURT.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= COURT.ground) {
      player.y = COURT.ground;
      player.vy = 0;
      player.grounded = true;
      events.push({ type: 'land', side });
    }
  }
}

function collidePlayer(state, side) {
  const p = state.players[side];
  const b = state.ball;
  const dx = b.x - p.x;
  const dy = b.y - p.y;
  const radius = COURT.playerRadius + COURT.ballRadius;
  const distance = Math.hypot(dx, dy);
  // The playable body is a dome, not a full circle below the sand.
  if (dy > 0 || distance >= radius) return false;
  const nx = distance > 0.001 ? dx / distance : 0;
  const ny = distance > 0.001 ? dy / distance : -1;
  b.x = p.x + nx * (radius + 0.05);
  b.y = p.y + ny * (radius + 0.05);
  const approach = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
  if (approach >= 0) return false;
  b.vx -= 1.88 * approach * nx;
  b.vy -= 1.88 * approach * ny;
  capBallSpeed(b);
  state.lastHit = side;
  state.pendingReturn = side;
  state.hitCount++;
  b.knuckle = null;
  if (state.secretMove && p.armedUntil >= state.clock) {
    p.armedUntil = -1;
    b.knuckle = { time: SECRET.duration, change: 0, ax: 0, ay: 0, side };
    return 'secret';
  }
  return true;
}

function capBallSpeed(b) {
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > COURT.maxBallSpeed) {
    b.vx *= COURT.maxBallSpeed / speed;
    b.vy *= COURT.maxBallSpeed / speed;
  }
}

// Knuckleball: a random push that changes direction every ~0.1-0.22s until it wears off or touches something.
function wobbleBall(state, dt) {
  const b = state.ball;
  const k = b.knuckle;
  if (!k) return;
  k.time -= dt;
  k.change -= dt;
  if (k.time <= 0) { b.knuckle = null; return; }
  if (k.change <= 0) {
    const angle = state.random() * Math.PI * 2;
    k.ax = Math.cos(angle) * SECRET.wobble;
    k.ay = Math.sin(angle) * SECRET.wobble * 0.7;
    k.change = 0.1 + state.random() * 0.12;
  }
  b.vx += k.ax * dt;
  b.vy += k.ay * dt;
  capBallSpeed(b);
}

function bufferJumps(state, controls) {
  state.players.forEach((p, side) => {
    const pressed = Boolean(controls[side].jump);
    if (pressed && !p.jumpDown && !p.grounded) p.jumpBuffer = JUMP_BUFFER;
    p.jumpDown = pressed;
  });
}

function trackSecretTaps(state, controls, events) {
  for (let side = 0; side < 2; side++) {
    if (side === 1 && state.mode === 'solo') continue;
    const p = state.players[side];
    const pressed = Boolean(controls[side].jump);
    if (pressed && !p.jumpHeld && state.secretMove) {
      p.taps = p.taps.filter(t => state.clock - t <= SECRET.window);
      p.taps.push(state.clock);
      if (p.taps.length >= SECRET.taps) {
        p.taps = [];
        p.armedUntil = state.clock + SECRET.armed;
        events.push({ type: 'charge', side });
      }
    }
    p.jumpHeld = pressed;
  }
}

function collideNet(b) {
  const left = COURT.netX - COURT.netWidth / 2;
  const right = COURT.netX + COURT.netWidth / 2;
  const x = clamp(b.x, left, right);
  const y = clamp(b.y, COURT.netTop, COURT.ground);
  const dx = b.x - x;
  const dy = b.y - y;
  const distance = Math.hypot(dx, dy);
  if (distance >= COURT.ballRadius) return false;
  let nx;
  let ny;
  let penetration;
  if (distance > 0.001) {
    nx = dx / distance;
    ny = dy / distance;
    penetration = COURT.ballRadius - distance;
  } else {
    const faces = [
      { gap: b.x - left, nx: -1, ny: 0 },
      { gap: right - b.x, nx: 1, ny: 0 },
      { gap: b.y - COURT.netTop, nx: 0, ny: -1 },
    ];
    const face = faces.reduce((a, c) => c.gap < a.gap ? c : a);
    nx = face.nx;
    ny = face.ny;
    penetration = COURT.ballRadius + face.gap;
  }
  b.x += nx * (penetration + 0.05);
  b.y += ny * (penetration + 0.05);
  const approach = b.vx * nx + b.vy * ny;
  if (approach < 0) {
    b.vx -= 1.8 * approach * nx;
    b.vy -= 1.8 * approach * ny;
    return true;
  }
  return false;
}

export function predictLanding(ball, targetY = COURT.ground - COURT.playerRadius - COURT.ballRadius) {
  const discriminant = ball.vy * ball.vy + 2 * COURT.ballGravity * (targetY - ball.y);
  if (discriminant < 0) return ball.x;
  const time = Math.max(0, (-ball.vy + Math.sqrt(discriminant)) / COURT.ballGravity);
  const low = COURT.ballRadius;
  const span = COURT.width - 2 * low;
  const raw = ball.x + ball.vx * time - low;
  const folded = ((raw % (2 * span)) + 2 * span) % (2 * span);
  return low + (folded > span ? 2 * span - folded : folded);
}

// One decision per incoming ball (each touch or new rally), so a whiff stays committed instead of flickering.
function planIncoming(state, tune, approaching) {
  const key = `${state.scores[0] + state.scores[1]}:${state.hitCount}`;
  if (!approaching || !tune.whiff && !tune.error) return { whiff: false, error: 0 };
  if (state.cpuPlan?.key !== key) {
    const random = state.random ?? Math.random;
    state.cpuPlan = { key, whiff: random() < tune.whiff, error: (random() * 2 - 1) * tune.error };
  }
  return state.cpuPlan;
}

export function computerInput(state) {
  const p = state.players[1];
  const b = state.ball;
  const tune = CPU_TUNING[cpuLevel(state.difficulty)];
  // Contact offsets were tuned for a 70-unit beaver; keep the same contact angles at any size.
  const size = COURT.playerRadius / 70;
  const bias = tune.bias * size;
  let target = 900;
  const approaching = b.x > COURT.netX || (b.vx > 0 && b.y < COURT.netTop);
  const plan = planIncoming(state, tune, approaching);
  if (approaching) {
    // Contact on the CPU's left shoulder sends the return across the net.
    target = predictLanding(b) + bias;
    if (b.y > 420) target = b.x + bias;
    target += plan.error;
    // A whiff misreads the ball by more than a body width, on the side with room, so it drops untouched.
    if (plan.whiff) target += (target > 900 ? -1 : 1) * (2 * COURT.playerRadius + COURT.ballRadius + 24);
  }
  target = clamp(target, COURT.netX + 80, COURT.width - COURT.playerRadius);
  return {
    left: p.x > target + tune.dead,
    right: p.x < target - tune.dead,
    jump: !plan.whiff && approaching && b.x > COURT.netX && Math.abs(b.x - p.x) < 115 * size
      && b.y > tune.jumpY && b.y < p.y - 35 * size && b.vy > -100,
  };
}

export function skipPointPause(state) {
  if (state.phase !== 'point') return false;
  state.timer = 0;
  return true;
}

export function stepMatch(state, inputs = [neutral(), neutral()], dt = COURT.step) {
  if (state.phase === 'over') return [];
  if (state.phase === 'point') {
    state.timer -= dt;
    if (state.timer <= 0) resetRally(state, state.server);
    return [];
  }
  const controls = [inputs[0] ?? neutral(), state.mode === 'solo' ? computerInput(state) : (inputs[1] ?? neutral())];
  const events = [];
  state.clock = (state.clock ?? 0) + dt;
  bufferJumps(state, controls);
  trackSecretTaps(state, controls, events);
  if (state.phase === 'serve') {
    const side = state.server;
    const input = controls[side];
    controls.forEach((control, i) => { if (i !== side) movePlayer(state.players[i], i, control, dt, events, state.moveSpeed); });
    state.players[side].vx = 0;
    holdServeBall(state);
    state.serveHeld = (state.serveHeld ?? 0) + dt;
    state.timer -= dt;
    const pressing = Boolean(input.left || input.right || input.jump);
    const cpuServing = state.mode === 'solo' && side === 1;
    // Keys still held from the previous point (or the banter skip) must be released before they can toss.
    if (!pressing) state.serveReady = true;
    const pressed = !cpuServing && state.serveReady && pressing && state.serveHeld >= SERVE.minHold;
    if (pressed || state.timer <= 0) {
      tossServe(state, pressed ? input : neutral());
      events.push({ type: 'serve', side });
    }
    return events;
  }
  state.rallyTime += dt;
  // Substeps bound relative travel, so fast spikes cannot tunnel through a dome or net.
  const ballSpeed = Math.max(COURT.maxBallSpeed, Math.hypot(state.ball.vx, state.ball.vy) + COURT.ballGravity * dt);
  const moveSpeed = state.moveSpeed ?? COURT.speed;
  const relativeSpeed = ballSpeed + Math.hypot(moveSpeed, COURT.jump);
  const subdivisions = Math.max(1, Math.ceil(relativeSpeed * dt / (COURT.ballRadius / 2)));
  const subDt = dt / subdivisions;
  for (let i = 0; i < subdivisions; i++) {
    controls.forEach((input, side) => movePlayer(state.players[side], side, input, subDt, events, moveSpeed));
    const b = state.ball;
    wobbleBall(state, subDt);
    b.vy += COURT.ballGravity * subDt;
    b.x += b.vx * subDt;
    b.y += b.vy * subDt;
    if (b.x < COURT.ballRadius) { b.x = COURT.ballRadius; b.vx = Math.abs(b.vx) * 0.95; }
    if (b.x > COURT.width - COURT.ballRadius) { b.x = COURT.width - COURT.ballRadius; b.vx = -Math.abs(b.vx) * 0.95; }
    if (b.y < COURT.ballRadius) { b.y = COURT.ballRadius; b.vy = Math.abs(b.vy) * 0.85; }
    if (collideNet(b)) { b.knuckle = null; events.push({ type: 'net' }); }
    for (let side = 0; side < 2; side++) {
      const contact = collidePlayer(state, side);
      if (contact) {
        const p = state.players[side];
        events.push({ type: 'hit', side, spike: !p.grounded && Math.abs(b.vx) > 500 });
        if (contact === 'secret') events.push({ type: 'secret', side });
      }
    }
    if (state.pendingReturn !== null && b.y + COURT.ballRadius < COURT.netTop
      && (state.pendingReturn === 0 ? b.x > COURT.netX : b.x < COURT.netX)) {
      events.push({ type: 'return', side: state.pendingReturn });
      state.pendingReturn = null;
    }
    if (b.y + COURT.ballRadius >= COURT.ground) {
      b.y = COURT.ground - COURT.ballRadius;
      b.knuckle = null;
      const winner = b.x < COURT.netX ? 1 : 0;
      state.scores[winner]++;
      state.server = winner;
      state.timer = state.pointPause ?? DEFAULT_POINT_PAUSE;
      state.phase = 'point';
      const target = state.winScore ?? DEFAULT_WIN_SCORE;
      const lead = state.scores[winner] - state.scores[1 - winner];
      if (state.scores[winner] >= target && (!winByTwo(target) || lead >= 2)) {
        state.phase = 'over';
        state.winner = winner;
      }
      events.push({ type: 'point', winner, matchOver: state.phase === 'over' });
      break;
    }
  }
  return events;
}
