import { COURT, SPEED_LEVELS, POINT_PAUSE_LEVELS, DEFAULT_POINT_PAUSE, WIN_SCORES, DEFAULT_WIN_SCORE, CPU_LEVELS, DEFAULT_CPU_LEVEL, cpuLevel, winByTwo, createMatch, stepMatch, skipPointPause } from './physics.js';
import { ARENAS, OUTFITS, resolveAppearance, drawScene, drawCharacterPreview, drawArenaPreview } from './art.js';
import { RetroAudio } from './audio.js';
import { pickQuips } from './quips.js';

const $ = id => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const audio = new RetroAudio();
const CPU_NAMES = { 1: 'BABY BEAVER', 2: 'WEEKEND BEAVER', 3: 'BUSY BEAVER', 4: 'EAGER BEAVER', 5: 'HARDCORE BEAVER' };
const defaults = { genderLeft: 'boy', genderRight: 'girl', outfitLeft: 'shorts', outfitRight: 'bikini', arena: 'dialup', difficulty: DEFAULT_CPU_LEVEL, speed: 1, winScore: DEFAULT_WIN_SCORE, pointPause: DEFAULT_POINT_PAUSE, theme: 'retro', track: 'boardwalk', volume: 18, soundEffects: true, secretMove: true };
const choices = { genderLeft: ['boy', 'girl'], genderRight: ['boy', 'girl'], arena: Object.keys(ARENAS), difficulty: CPU_LEVELS, speed: SPEED_LEVELS, winScore: WIN_SCORES, pointPause: POINT_PAUSE_LEVELS, theme: ['retro', 'modern'], track: ['boardwalk', 'hold', 'mall'] };
let toastTimer;
function toast(message) {
  $('toast').textContent = message; $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
}

function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('bbball-settings') ?? '{}');
    const result = { ...defaults };
    if (!saved || typeof saved !== 'object') return result;
    for (const [key, values] of Object.entries(choices)) {
      if (values.includes(saved[key])) result[key] = saved[key];
    }
    for (const side of ['Left', 'Right']) {
      const genderKey = `gender${side}`;
      const outfitKey = `outfit${side}`;
      // Preserve pre-gender outfit preferences when upgrading an installed game.
      if (!choices[genderKey].includes(saved[genderKey])) {
        const previous = Object.entries(OUTFITS).find(([, options]) => options.some(o => o.id === saved[outfitKey]));
        if (previous) result[genderKey] = previous[0];
      }
      result[outfitKey] = resolveAppearance(result[genderKey], saved[outfitKey]).outfit;
    }
    // Older versions saved Chill/Normal/Spicy; map them onto levels 2/3/4.
    result.difficulty = cpuLevel(saved.difficulty);
    if (Number.isFinite(saved.volume)) result.volume = Math.max(0, Math.min(50, saved.volume));
    if (typeof saved.soundEffects === 'boolean') result.soundEffects = saved.soundEffects;
    if (typeof saved.secretMove === 'boolean') result.secretMove = saved.secretMove;
    return result;
  } catch (error) {
    console.warn('BBBall settings could not be read:', error);
    toast('Saved settings could not be read. Using beach defaults.');
    return { ...defaults };
  }
}

const settings = readSettings();
let mode = 'solo';
let state = createMatch();
let playing = false;
let paused = false;
let accumulator = 0;
let previous = null;
let lastTime = 0;
let visualTime = 0;
let size = { width: 1200, height: 700 };
let pointSerial = 0;
let installPrompt = null;
let musicBusy = false;
let storageWarning = false;
let secretFlashUntil = 0;
const keys = new Set();
const pointers = new Map();
// Presses released before the next physics step still count once, so quick taps are never dropped.
const tapped = new Set();
const tappedPointers = [];
// When both directions are held, the most recently pressed one wins (no dead stop while rolling between keys).
const preferredDir = ['right', 'left'];
const KEY_ACTIONS = { KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'jump'], ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'jump'] };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const newMatch = () => createMatch({ mode, difficulty: settings.difficulty, speed: settings.speed, pointPause: settings.pointPause, winScore: settings.winScore, secretMove: settings.secretMove });

function clearInput() {
  keys.clear(); pointers.clear(); tapped.clear(); tappedPointers.length = 0;
  document.querySelectorAll('.touch-player button').forEach(b => b.classList.remove('pressed'));
}

function noteDirection(side, action) {
  if (action !== 'left' && action !== 'right') return;
  preferredDir[side] = action;
  // Solo players may use the arrow keys for the left beaver too.
  if (side === 1 && mode === 'solo') preferredDir[0] = action;
}

function inputs() {
  const has = code => keys.has(code) || tapped.has(code);
  // Solo players may use either key set, since the CPU owns the right side.
  const solo = mode === 'solo';
  const result = [
    { left: has('KeyA') || (solo && has('ArrowLeft')), right: has('KeyD') || (solo && has('ArrowRight')), jump: has('KeyW') || (solo && has('ArrowUp')) },
    { left: has('ArrowLeft'), right: has('ArrowRight'), jump: has('ArrowUp') },
  ];
  for (const { side, action } of [...pointers.values(), ...tappedPointers]) result[side][action] = true;
  result.forEach((input, side) => {
    if (input.left && input.right) input[preferredDir[side] === 'left' ? 'right' : 'left'] = false;
  });
  return result;
}

function updateScore() {
  $('left-score').textContent = state.scores[0];
  $('right-score').textContent = state.scores[1];
}

const GENDER_NAMES = {
  retro: { boy: 'BOY', girl: 'GIRL', coed: 'boy beavers, girl beavers' },
  modern: { boy: 'HE/HIM/THEM BEAVER', girl: 'SHE/HER/THEM BEAVER', coed: 'he/him/them beavers, she/her/them beavers' }
};
const genderName = gender => GENDER_NAMES[settings.theme][gender];

function applySettings() {
  $('arena-label').textContent = ARENAS[settings.arena].name;
  const modern = settings.theme === 'modern';
  for (const label of document.querySelectorAll('[data-gender-name]')) label.textContent = genderName(label.dataset.genderName).replaceAll('/', '/\u200B');
  $('coed-line').textContent = GENDER_NAMES[settings.theme].coed;
  for (const radio of document.querySelectorAll('input[name="theme"]')) radio.checked = radio.value === settings.theme;
  $('era-toggle').innerHTML = modern ? '⏪<span> BACK TO 1999</span>' : '⚡<span> BACK TO THE FUTURE</span>';
  $('era-toggle').title = modern ? "Back to 1999 (Totally '99 look)" : 'Back to the Future (modern look)';
  $('era-toggle').setAttribute('aria-label', modern ? "Back to 1999: switch to the Totally '99 look" : 'Back to the Future: switch to the modern look');
  for (const side of ['Left', 'Right']) {
    const gender = settings[`gender${side}`];
    const outfit = settings[`outfit${side}`];
    const lowerSide = side.toLowerCase();
    const select = $(`outfit-${lowerSide}`);
    if (select.dataset.gender !== gender) {
      select.replaceChildren(...OUTFITS[gender].map(o => new Option(`${o.name} · ${o.tagline}`, o.id)));
      select.dataset.gender = gender;
    }
    select.value = outfit;
    const name = OUTFITS[gender].find(o => o.id === outfit).name;
    $(`${lowerSide}-outfit-label`).textContent = `${genderName(gender)} · ${name.toUpperCase()}`;
    const preview = $(`preview-${lowerSide}`);
    preview.setAttribute('aria-label', `${genderName(gender).toLowerCase()} wearing ${name}`);
    drawCharacterPreview(preview.getContext('2d'), preview.width, preview.height, gender, outfit, settings.arena, settings.theme);
    for (const radio of document.querySelectorAll(`input[name="gender-${lowerSide}"]`)) {
      radio.checked = radio.value === gender;
      const mini = radio.parentElement.querySelector('canvas');
      const miniOutfit = radio.value === gender ? outfit : OUTFITS[radio.value][0].id;
      drawCharacterPreview(mini.getContext('2d'), mini.width, mini.height, radio.value, miniOutfit, settings.arena, settings.theme);
    }
  }
  for (const button of document.querySelectorAll('[data-arena]')) {
    button.setAttribute('aria-pressed', button.dataset.arena === settings.arena);
    const preview = button.querySelector('canvas');
    drawArenaPreview(preview.getContext('2d'), preview.width, preview.height, button.dataset.arena, settings.theme);
  }
  $('arena').value = settings.arena;
  $('volume-label').textContent = `${settings.volume}%`;
  state.difficulty = settings.difficulty;
  updateCpuLabel();
  state.moveSpeed = COURT.speed * settings.speed;
  state.pointPause = settings.pointPause;
  state.winScore = settings.winScore;
  state.secretMove = settings.secretMove;
  $('match-rule').textContent = `FIRST TO ${settings.winScore}${winByTwo(settings.winScore) ? ' · WIN BY 2' : ''}`;
  document.documentElement.dataset.theme = settings.theme;
  document.querySelector('meta[name=theme-color]').content = settings.theme === 'modern' ? '#f5eee2' : '#008080';
  audio.configure(settings.track, settings.volume / 100);
  audio.setEffects(settings.soundEffects);
}

function saveSettings() {
  try { localStorage.setItem('bbball-settings', JSON.stringify(settings)); }
  catch (error) {
    console.warn('BBBall settings could not be saved:', error);
    if (!storageWarning) { storageWarning = true; toast('Settings work for this visit, but browser storage is unavailable.'); }
  }
}

const settingIds = { outfitLeft: 'outfit-left', outfitRight: 'outfit-right', arena: 'arena', difficulty: 'difficulty', speed: 'speed', winScore: 'win-score', pointPause: 'point-pause', track: 'track', volume: 'volume', soundEffects: 'sound-effects', secretMove: 'secret-move' };
const numericSettings = new Set(['volume', 'speed', 'winScore', 'pointPause', 'difficulty']);
const booleanSettings = new Set(['soundEffects', 'secretMove']);
for (const [key, id] of Object.entries(settingIds)) {
  if (booleanSettings.has(key)) $(id).checked = settings[key];
  else $(id).value = settings[key];
  $(id).addEventListener(key === 'volume' ? 'input' : 'change', () => {
    settings[key] = booleanSettings.has(key) ? $(id).checked : numericSettings.has(key) ? Number($(id).value) : $(id).value;
    applySettings();
    saveSettings();
  });
}
function setTheme(theme) {
  if (settings.theme === theme) return;
  settings.theme = theme;
  applySettings(); saveSettings();
}
for (const radio of document.querySelectorAll('input[name="theme"]')) {
  radio.addEventListener('change', () => { if (radio.checked) setTheme(radio.value); });
}
$('era-toggle').addEventListener('click', () => {
  setTheme(settings.theme === 'modern' ? 'retro' : 'modern');
  toast(settings.theme === 'modern' ? 'Great Scott! Welcome to the future.' : "Rewound to 1999. Be kind, rewind.");
});
for (const side of ['Left', 'Right']) {
  for (const radio of document.querySelectorAll(`input[name="gender-${side.toLowerCase()}"]`)) {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      settings[`gender${side}`] = radio.value;
      settings[`outfit${side}`] = resolveAppearance(radio.value, settings[`outfit${side}`]).outfit;
      applySettings(); saveSettings();
    });
  }
}
document.querySelectorAll('[data-arena]').forEach(button => button.addEventListener('click', () => {
  settings.arena = button.dataset.arena;
  applySettings(); saveSettings();
}));
applySettings();

function updateCpuLabel() {
  $('right-keys').innerHTML = mode === 'solo'
    ? `CPU LV ${settings.difficulty}<span class="kh-word"> · ${CPU_NAMES[settings.difficulty]}</span>`
    : 'P2 <kbd>←</kbd><kbd>→</kbd><span class="kh-word"> move ·</span> <kbd>↑</kbd><span class="kh-word"> jump</span>';
}

function updateMode() {
  $('right-name').textContent = mode === 'solo' ? 'CPU / BEAVER 02' : 'YOU TOO / BEAVER 02';
  $('right-card-title').textContent = mode === 'solo' ? 'CPU BEAVER · RIGHT SIDE' : 'THEIR BEAVER / PLAYER 2 · RIGHT SIDE';
  updateCpuLabel();
  $('left-keys').innerHTML = mode === 'solo'
    ? 'P1 <kbd>A</kbd><kbd>D</kbd><span class="kh-word"> or</span> <kbd>←</kbd><kbd>→</kbd><span class="kh-word"> move ·</span> <kbd>W</kbd>/<kbd>↑</kbd><span class="kh-word"> jump</span>'
    : 'P1 <kbd>A</kbd><kbd>D</kbd><span class="kh-word"> move ·</span> <kbd>W</kbd><span class="kh-word"> jump</span>';
  $('touch-p2').hidden = mode !== 'duo';
  document.querySelectorAll('.mode').forEach(button => {
    const selected = button.dataset.mode === mode;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', selected);
  });
}
document.querySelectorAll('.mode').forEach(button => button.addEventListener('click', () => {
  mode = button.dataset.mode;
  updateMode();
}));
updateMode();

async function syncAudio() {
  try { await audio.setActive(!document.hidden && !paused && !$('settings').open); }
  catch (error) { console.error('Audio state failed:', error); toast('Audio could not resume. Toggle music to try again.'); }
}

function startMatch() {
  clearInput();
  state = newMatch(); previous = null;
  playing = true; paused = false; accumulator = 0; pointSerial = 0;
  $('home').hidden = true; $('pause-overlay').hidden = true;
  $('announcement').hidden = false; $('announcement').textContent = '';
  $('pause').disabled = false; $('new-match').disabled = false;
  $('pause').innerHTML = 'Pause <kbd>P</kbd>';
  $('status').textContent = 'SERVING UP QUESTIONABLE LIFE CHOICES.';
  updateScore(); canvas.focus(); syncAudio();
  audio.unlock().catch(error => {
    console.error('Game sounds could not start:', error);
    toast('Game sounds could not start. Check browser audio permissions.');
  });
}
$('start').addEventListener('click', startMatch);
$('new-match').addEventListener('click', startMatch);

function pauseMatch() {
  if (!playing || state.phase === 'over') return;
  paused = true; accumulator = 0; clearInput();
  $('pause-overlay').hidden = false;
  $('announcement').hidden = true;
  $('pause-title').textContent = 'TIME OUT.';
  $('pause-detail').textContent = "Your beavers aren't going anywhere.";
  $('resume').textContent = 'BACK TO THE BEACH ↗';
  $('pause').innerHTML = 'Resume <kbd>P</kbd>';
  $('status').textContent = 'PAUSED. GO GET YOUR SUNNY D.';
  syncAudio();
}
function resumeMatch() {
  if ($('settings').open) return;
  if (state.phase === 'over') { startMatch(); return; }
  paused = false; accumulator = 0; lastTime = performance.now();
  $('pause-overlay').hidden = true; $('announcement').hidden = false;
  $('pause').innerHTML = 'Pause <kbd>P</kbd>';
  canvas.focus(); syncAudio();
}
$('pause').addEventListener('click', () => paused ? resumeMatch() : pauseMatch());
$('resume').addEventListener('click', resumeMatch);
$('menu').addEventListener('click', () => {
  playing = false; paused = false; clearInput();
  state = newMatch(); previous = null;
  $('home').hidden = false; $('pause-overlay').hidden = true;
  $('announcement').hidden = false; $('announcement').textContent = '';
  $('pause').disabled = true; $('new-match').disabled = true;
  $('pause').innerHTML = 'Pause <kbd>P</kbd>';
  $('status').textContent = 'OFFLINE-READY. EMOTIONALLY UNPREPARED.';
  updateScore(); syncAudio(); $('start').focus();
});

function openSettings() {
  if (playing && !paused) pauseMatch();
  clearInput(); $('settings').showModal(); syncAudio();
}
$('settings-open').addEventListener('click', openSettings);
$('customize').addEventListener('click', openSettings);
$('settings').addEventListener('close', syncAudio);

$('music-toggle').addEventListener('click', async () => {
  if (musicBusy) return;
  musicBusy = true;
  const enabled = !audio.enabled;
  try {
    await audio.enable(enabled);
    $('music-toggle').setAttribute('aria-pressed', enabled);
    $('music-toggle').setAttribute('aria-label', enabled ? 'Turn music off' : 'Turn music on');
  } catch (error) {
    console.error('Music could not start:', error);
    toast('Music is unavailable. Check browser audio permissions.');
  } finally { musicBusy = false; }
});

if (!document.fullscreenEnabled) $('fullscreen').hidden = true;
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('app').requestFullscreen();
  } catch (error) { console.error('Fullscreen failed:', error); toast('Fullscreen was blocked by your browser. You can also use F11.'); }
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
});

document.addEventListener('keydown', event => {
  if ($('settings').open || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return;
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (playing) { event.preventDefault(); if (!event.repeat) paused ? resumeMatch() : pauseMatch(); }
    return;
  }
  if (KEY_ACTIONS[event.code] && playing && !paused) {
    event.preventDefault(); keys.add(event.code);
    if (!event.repeat) { tapped.add(event.code); noteDirection(...KEY_ACTIONS[event.code]); skipPointPause(state); }
  }
});
document.addEventListener('keyup', event => keys.delete(event.code));
for (const button of document.querySelectorAll('.touch-player button')) {
  button.addEventListener('pointerdown', event => {
    if (!playing || paused || $('settings').open) return;
    event.preventDefault(); button.setPointerCapture(event.pointerId);
    const press = { side: Number(button.dataset.side), action: button.dataset.action };
    pointers.set(event.pointerId, press); tappedPointers.push(press);
    preferredDir[press.side] = press.action === 'jump' ? preferredDir[press.side] : press.action;
    skipPointPause(state);
    button.classList.add('pressed');
  });
  const release = event => {
    pointers.delete(event.pointerId);
    const held = [...pointers.values()].some(p => p.side === Number(button.dataset.side) && p.action === button.dataset.action);
    button.classList.toggle('pressed', held);
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}
window.addEventListener('blur', () => { clearInput(); pauseMatch(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseMatch(); syncAudio(); });

function announcePoint(event) {
  updateScore();
  audio.effect(event.matchOver ? 'win' : mode === 'solo' && event.winner === 1 ? 'miss' : 'point');
  const winner = event.winner;
  const winnerName = winner === 0 ? 'BEAVER 01' : mode === 'solo' ? 'CPU BEAVER' : 'BEAVER 02';
  const loserName = winner === 0 ? mode === 'solo' ? 'CPU' : 'P2' : 'P1';
  const genders = [settings.genderLeft, settings.genderRight];
  const quips = pickQuips(genders[winner], genders[1 - winner], pointSerial);
  const skipHint = document.createElement('small');
  skipHint.className = 'skip-hint';
  $('announcement').replaceChildren(`${winnerName}: ${quips.win}\n${loserName}: ${quips.lose}`, skipHint);
  pointSerial++;
  $('status').textContent = `${winnerName} SCORES. NEXT SERVE: ${winner === 0 ? 'LEFT' : 'RIGHT'}.`;
  if (event.matchOver) {
    paused = true;
    $('announcement').hidden = true;
    $('pause-overlay').hidden = false;
    $('pause-title').textContent = `${winnerName} WINS!`;
    $('pause-detail').textContent = `${state.scores[0]} – ${state.scores[1]}. ${quips.final}`;
    $('resume').textContent = 'ONE MORE RALLY? REMATCH ↗';
    $('pause').disabled = true;
    const finishedMatch = state;
    setTimeout(() => { if (state === finishedMatch) syncAudio(); }, 950);
  }
}

new ResizeObserver(entries => {
  const { width, height } = entries[0].contentRect;
  size = { width, height };
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}).observe(canvas);

function frame(now) {
  const elapsed = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
  lastTime = now;
  if (!paused && !document.hidden) visualTime += elapsed;
  if (playing && !paused && !$('settings').open) {
    accumulator += elapsed;
    while (accumulator >= COURT.step) {
      previous = snapshot(state);
      const events = stepMatch(state, inputs());
      tapped.clear(); tappedPointers.length = 0;
      accumulator -= COURT.step;
      for (const event of events) {
        if (event.type === 'point') announcePoint(event);
        else if (event.type === 'secret') {
          secretFlashUntil = visualTime + 1.6;
          $('announcement').textContent = `🌀 KNUCKLE-BEAVER! ${event.side === 0 ? 'P1' : 'P2'} WENT FULL MATRIX.`;
          audio.effect('secret');
        } else if (event.type !== 'hit' || !events.some(e => e.type === 'secret')) audio.effect(event.type === 'hit' && event.spike ? 'spike' : event.type);
      }
      if (paused) { accumulator = 0; break; }
    }
    if (state.phase === 'point') {
      const hint = $('announcement').querySelector('.skip-hint');
      if (hint) hint.textContent = `PRESS ANY MOVE/JUMP KEY TO SKIP · ${Math.max(1, Math.ceil(state.timer))}`;
    } else if (state.phase === 'serve') {
      const server = state.server === 0 ? 'BEAVER 01' : mode === 'solo' ? 'CPU BEAVER' : 'BEAVER 02';
      $('announcement').textContent = mode === 'solo' && state.server === 1
        ? `${server} SERVES…`
        : `${server} · TAP ${state.server === 0 ? 'A/D/W' : '←/→/↑'} TO TOSS · ${Math.max(1, Math.ceil(state.timer))}`;
    } else if (state.phase === 'rally') {
      if (visualTime >= secretFlashUntil) $('announcement').textContent = '';
      $('status').textContent = `RALLY ON · ${state.hitCount} ${state.hitCount === 1 ? 'HIT' : 'HITS'} · KEEP IT OFF THE SAND.`;
    }
  }
  drawScene(ctx, size.width, size.height, renderView(), settings, visualTime, !playing, reducedMotion.matches);
  requestAnimationFrame(frame);
}

// Physics runs at a fixed 120 Hz; drawing a blend of the last two steps keeps motion smooth at any refresh rate.
function snapshot(s) {
  return { phase: s.phase, players: s.players.map(p => ({ x: p.x, y: p.y })), ball: { x: s.ball.x, y: s.ball.y } };
}

function renderView() {
  if (!playing || paused || !previous || previous.phase !== state.phase) return state;
  const t = Math.min(1, accumulator / COURT.step);
  const mix = (from, to) => from + (to - from) * t;
  return {
    ...state,
    players: state.players.map((p, i) => ({ ...p, x: mix(previous.players[i].x, p.x), y: mix(previous.players[i].y, p.y) })),
    ball: { ...state.ball, x: mix(previous.ball.x, state.ball.x), y: mix(previous.ball.y, state.ball.y) },
  };
}
requestAnimationFrame(frame);

// Already installed: the Windows app serves the game on this fixed local address (see installer/BBBall.cs),
// and an installed browser app runs in its own window. Neither needs the browser's install offer.
const DESKTOP_APP_HOST = '127.0.0.1:41739';
const alreadyInstalled = () => location.host === DESKTOP_APP_HOST
  || ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].some(m => matchMedia(`(display-mode: ${m})`).matches)
  || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  if (alreadyInstalled()) return;
  installPrompt = event; $('install').hidden = false;
});
$('install').addEventListener('click', async () => {
  if (!installPrompt) return;
  try { await installPrompt.prompt(); await installPrompt.userChoice; }
  catch (error) { console.error('Installation prompt failed:', error); toast('Install from your browser menu instead.'); }
  installPrompt = null; $('install').hidden = true;
});
window.addEventListener('appinstalled', () => { $('install').hidden = true; toast('BBBall installed. The beach is now local.'); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(error => {
    console.error('Offline installation failed:', error);
    toast('Offline setup failed. Keep the local server running and reload to retry.');
  });
}
