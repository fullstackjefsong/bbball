import { COURT } from './physics.js';

// kind selects the scene painter; colour keys are softened automatically for the modern theme.
export const ARENAS = {
  dialup: { kind: 'beach', name: '01 / DIAL-UP DUNES', skyTop: '#3fb8f0', sky: '#a8e8ff', sea: '#00b4c8', deep: '#008ea8', sand: '#ffd98a', sun: '#ffe600', title: "YOU'VE GOT SAND!", subtitle: '56K. Busy signal incl.', accent: '#ff3fa4' },
  dotcom: { kind: 'beach', name: '02 / DOT-COM COVE', skyTop: '#6a3cff', sky: '#ff9ad5', sea: '#4b6fe0', deep: '#2d3fa8', sand: '#ffc48f', sun: '#ff8a3d', title: 'SAND.com', subtitle: 'No profit. Just vibes.', accent: '#00e0c6' },
  mall: { kind: 'beach', name: '03 / FOOD COURT COAST', skyTop: '#ff6ec7', sky: '#ffd1ec', sea: '#1fc9a7', deep: '#0f9e8a', sand: '#ffe29a', sun: '#fff04d', title: 'MALL WATER', subtitle: 'Now 40% less fountain.', accent: '#7a3cff' },
  club: { kind: 'gym', name: '04 / BOYS & GIRLS CLUB', skyTop: '#f4e9cc', sky: '#e9d8ae', sand: '#dda15e', accent: '#1f6fd1', trim: '#e63946', title: 'FIELD TRIP FORMS', subtitle: 'Due Friday. In pen. Signed.' },
  school: { kind: 'school', name: '05 / SCHOOL BEACH VOLLEYBALL PIT', skyTop: '#4ab3ff', sky: '#c4ecff', sand: '#f6d38a', sun: '#ffe14d', brick: '#b5523b', grass: '#62c04a', accent: '#ffcc00', title: 'Y2K DRILL @ 2PM', subtitle: 'Bring a flashlight & canned corn.' },
  parking: { kind: 'lot', name: '06 / MALL PARKING LOT', skyTop: '#ff6f61', sky: '#ffc988', sand: '#5b5b66', sun: '#ffe066', facade: '#efe0c8', accent: '#ff2fb4', stripe: '#ffe14d', title: 'MIDNIGHT MADNESS', subtitle: 'Scrunchies 3 for $5. No refunds.' },
};

export const OUTFITS = {
  boy: [
    { id: 'shorts', name: 'Swim shorts', tagline: 'Boardwalk bro' },
    { id: 'surf', name: 'Surf shirt', tagline: 'Radical rashguard' },
    { id: 'tracksuit', name: 'Neon windbreaker', tagline: 'Too cool for dial-up' },
    { id: 'overalls', name: 'Denim overalls', tagline: 'Backwards-cap economics' },
    { id: 'grunge', name: 'Grunge flannel', tagline: 'Smells like beaver spirit' },
    { id: 'jersey', name: 'XXXL jersey', tagline: 'Baggy is a lifestyle' },
    { id: 'boyband', name: 'Boy-band tank', tagline: 'Frosted tips, zero regrets' },
    { id: 'raver', name: 'Rave kid JNCOs', tagline: 'Glow sticks at noon' },
  ],
  girl: [
    { id: 'bikini', name: 'Bikini', tagline: 'Pool-party CEO' },
    { id: 'onepiece', name: 'Sporty one-piece', tagline: 'Aerobics hotline' },
    { id: 'dress', name: 'Denim dress', tagline: 'Mall royalty' },
    { id: 'roller', name: 'Roller-girl jacket', tagline: 'Dial-up disco' },
    { id: 'plaid', name: 'Yellow plaid set', tagline: 'As if!' },
    { id: 'velour', name: 'Velour tracksuit', tagline: 'Rhinestone-certified' },
    { id: 'babydoll', name: 'Babydoll dress', tagline: 'Butterfly clip overload' },
    { id: 'platform', name: 'Crop top & space buns', tagline: 'Platform sneaker energy' },
  ],
};

export function resolveAppearance(gender, outfit) {
  const selectedGender = gender === 'girl' ? 'girl' : 'boy';
  const options = OUTFITS[selectedGender];
  return { gender: selectedGender, outfit: options.some(o => o.id === outfit) ? outfit : options[0].id };
}

function soften(hex) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  s *= 0.42; l += (0.8 - l) * 0.3;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const channel = t => {
    t = (t + 1) % 1;
    const v = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    return Math.round(v * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(h + 1 / 3)}${channel(h)}${channel(h - 1 / 3)}`;
}

const paletteCache = new Map();
export function arenaPalette(arena, theme = 'retro') {
  const key = `${arena}:${theme}`;
  if (!paletteCache.has(key)) {
    const source = ARENAS[arena] ?? ARENAS.dialup;
    const palette = { ...source };
    if (theme === 'modern') {
      for (const [name, value] of Object.entries(source)) {
        if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) palette[name] = soften(value);
      }
    }
    paletteCache.set(key, palette);
  }
  return paletteCache.get(key);
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function rounded(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

// Keeps lettering readable when the right-hand beaver is drawn mirrored.
function unmirroredText(ctx, text, x, y) {
  ctx.save();
  if (ctx.getTransform().a < 0) { ctx.scale(-1, 1); x = -x; }
  ctx.fillText(text, x, y);
  ctx.restore();
}

function fitText(ctx, text, x, y, maxWidth, size, weight = 'bold', family = 'Arial') {
  let px = size;
  ctx.font = `${weight} ${px}px ${family}`;
  while (px > 8 && ctx.measureText(text).width > maxWidth) { px--; ctx.font = `${weight} ${px}px ${family}`; }
  ctx.fillText(text, x, y);
}

function palm(ctx, x, y, scale, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * flip, scale);
  ctx.strokeStyle = '#927d58';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.quadraticCurveTo(30, -100, 5, -190); ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    const endX = i * 43;
    const endY = -180 + Math.abs(i) * 18;
    ctx.fillStyle = i % 2 ? '#778e67' : '#859c71';
    ctx.beginPath();
    ctx.moveTo(5, -190);
    ctx.quadraticCurveTo(endX * 0.8, -240, endX, endY);
    ctx.quadraticCurveTo(endX * 0.5, -182, 5, -190);
    ctx.fill();
  }
  ellipse(ctx, 0, -180, 10, 12, '#8d7150');
  ellipse(ctx, 15, -180, 9, 11, '#a08657');
  ctx.restore();
}

function sunAndClouds(ctx, a, sunX = 933, sunY = 143, radius = 65) {
  ellipse(ctx, sunX, sunY, radius, radius, a.sun);
  ctx.globalAlpha = 0.5;
  for (const [x, y, s] of [[170, 90, 1], [680, 106, 0.7], [1080, 63, 0.5]]) {
    ellipse(ctx, x, y, 60 * s, 12 * s, '#fff9e3');
    ellipse(ctx, x + 30 * s, y - 8 * s, 35 * s, 16 * s, '#fff9e3');
  }
  ctx.globalAlpha = 1;
}

function flatGround(ctx, color, top = 430) {
  ctx.fillStyle = color;
  ctx.fillRect(-1200, top, 3600, 1400);
}

function beachScene(ctx, a, arena, time, reduced) {
  sunAndClouds(ctx, a);
  ctx.fillStyle = a.sea; ctx.fillRect(-1200, 265, 3600, 190);
  ctx.fillStyle = a.deep; ctx.fillRect(-1200, 309, 3600, 95);
  ctx.strokeStyle = '#f5f0d7';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.4;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 9; col++) {
      const wave = reduced ? 0 : Math.sin(time * 0.5 + row + col) * 5;
      const x = col * 150 + row * 19 + wave;
      ctx.beginPath(); ctx.moveTo(x, 282 + row * 24); ctx.lineTo(x + 40 + row * 4, 282 + row * 24); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = a.sand;
  ctx.beginPath(); ctx.moveTo(-1200, 425); ctx.lineTo(0, 425); ctx.quadraticCurveTo(350, 406, 660, 429); ctx.quadraticCurveTo(970, 449, 1200, 409); ctx.lineTo(2400, 409); ctx.lineTo(2400, 1400); ctx.lineTo(-1200, 1400); ctx.fill();
  ctx.strokeStyle = '#fbf1d8'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(0, 424); ctx.quadraticCurveTo(350, 405, 660, 428); ctx.quadraticCurveTo(970, 448, 1200, 408); ctx.stroke();
  palm(ctx, 1120, 445, 1.25, -1);
  palm(ctx, 84, 429, 0.9);
  if (arena === 'dotcom') {
    rounded(ctx, 740, 302, 125, 86, 8, '#f7eedd', '#8a839b');
    rounded(ctx, 751, 312, 103, 52, 3, '#7a88a0');
    ctx.font = 'bold 20px monospace'; ctx.fillStyle = '#d4e4c5'; ctx.textAlign = 'center'; ctx.fillText('BUY SAND', 802, 344);
    ctx.fillStyle = '#bcb0b8'; ctx.fillRect(785, 387, 34, 15);
    rounded(ctx, 756, 400, 100, 9, 3, '#d0bec1');
  }
  if (arena === 'mall') {
    rounded(ctx, 710, 336, 144, 69, 3, '#ceb6a0');
    ctx.fillStyle = '#ac8671';
    for (let i = 0; i < 6; i++) ctx.fillRect(715 + i * 24, 328, 16, 19);
    ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d7'; ctx.fillText('FOOD COURT', 782, 369);
    ctx.fillStyle = '#8e9c82'; ctx.fillRect(766, 380, 30, 25);
  }
}

function gymScene(ctx, a) {
  ctx.strokeStyle = '#00000014'; ctx.lineWidth = 2;
  for (let y = 28; y < 430; y += 28) {
    ctx.beginPath(); ctx.moveTo(-1200, y); ctx.lineTo(2400, y); ctx.stroke();
    for (let x = (y / 28) % 2 ? -1200 : -1172; x < 2400; x += 56) { ctx.beginPath(); ctx.moveTo(x, y - 28); ctx.lineTo(x, y); ctx.stroke(); }
  }
  ctx.fillStyle = a.accent; ctx.fillRect(-1200, 330, 3600, 34);
  ctx.fillStyle = a.trim; ctx.fillRect(-1200, 364, 3600, 10);
  for (const x of [250, 520, 790]) {
    rounded(ctx, x, 42, 170, 82, 3, '#bfe6ff', '#6b6b6b');
    ctx.strokeStyle = '#6b6b6b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 85, 42); ctx.lineTo(x + 85, 124); ctx.moveTo(x, 83); ctx.lineTo(x + 170, 83); ctx.stroke();
  }
  rounded(ctx, 330, 168, 540, 92, 4, '#fffdf2', a.accent);
  ctx.textAlign = 'center';
  ctx.fillStyle = a.accent; fitText(ctx, 'BOYS & GIRLS CLUB', 600, 215, 500, 40, '400', 'Impact, "Arial Black", sans-serif');
  ctx.fillStyle = a.trim; fitText(ctx, 'CO-ED SINCE BEFORE IT WAS COOL · NO POGS ON THE COURT', 600, 244, 500, 14, 'bold', '"Comic Sans MS", cursive');
  // Basketball hoop and a wall clock stuck at the end of fourth period.
  rounded(ctx, 40, 150, 120, 80, 3, '#ffffff', '#555555');
  ctx.strokeStyle = a.trim; ctx.lineWidth = 3; ctx.strokeRect(78, 180, 44, 32);
  ctx.strokeStyle = '#ff7b00'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(100, 236, 24, 5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 1.5;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(100 + i * 7, 239); ctx.lineTo(100 + i * 5, 270); ctx.stroke(); }
  ellipse(ctx, 1085, 95, 34, 34, '#ffffff');
  ctx.strokeStyle = '#333333'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(1085, 95, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(1085, 95); ctx.lineTo(1085, 72); ctx.moveTo(1085, 95); ctx.lineTo(1100, 103); ctx.stroke();
  flatGround(ctx, a.sand);
  ctx.strokeStyle = '#00000022'; ctx.lineWidth = 2;
  for (let y = 448; y < 700; y += 20) { ctx.beginPath(); ctx.moveTo(-1200, y); ctx.lineTo(2400, y); ctx.stroke(); }
  for (let y = 430, row = 0; y < 700; y += 20, row++) {
    for (let x = (row % 3) * 140 - 1200; x < 2400; x += 420) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 20); ctx.stroke(); }
  }
  ctx.fillStyle = '#ffffff33'; ctx.fillRect(-1200, 430, 3600, 6);
}

function schoolScene(ctx, a) {
  sunAndClouds(ctx, a, 1060, 92, 52);
  ctx.fillStyle = a.brick; ctx.fillRect(110, 200, 780, 230);
  ctx.fillStyle = '#7d3a2a'; ctx.fillRect(96, 188, 808, 16);
  ctx.strokeStyle = '#00000022'; ctx.lineWidth = 1.5;
  for (let y = 214; y < 430; y += 14) {
    ctx.beginPath(); ctx.moveTo(110, y); ctx.lineTo(890, y); ctx.stroke();
    for (let x = 110 + ((y / 14) % 2) * 15; x < 890; x += 30) { ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x, y); ctx.stroke(); }
  }
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      if (row === 1 && (col === 2 || col === 3)) continue;
      const x = 140 + col * 125, y = 222 + row * 96;
      rounded(ctx, x, y, 92, 62, 2, '#cfefff', '#f4efe2');
      ctx.strokeStyle = '#f4efe2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 46, y); ctx.lineTo(x + 46, y + 62); ctx.stroke();
    }
  }
  rounded(ctx, 418, 330, 164, 100, 2, '#8b5a3c', '#5b3a26');
  ctx.fillStyle = '#5b3a26'; ctx.fillRect(498, 330, 4, 100);
  rounded(ctx, 300, 130, 400, 54, 4, '#14213d', a.accent);
  ctx.textAlign = 'center'; ctx.fillStyle = a.accent;
  fitText(ctx, 'HOME OF THE FIGHTING BEAVERS', 500, 165, 370, 24, '400', 'Impact, "Arial Black", sans-serif');
  // Aluminium bleachers and a chain-link fence around the sand pit.
  for (let i = 0; i < 4; i++) rounded(ctx, 930 + i * 14, 318 + i * 28, 250 - i * 28, 9, 2, '#c9ced6', '#8a9099');
  ctx.fillStyle = a.grass; ctx.fillRect(-1200, 412, 3600, 30);
  ctx.save(); ctx.globalAlpha = 0.45; ctx.strokeStyle = '#7e8790'; ctx.lineWidth = 1.5;
  for (let x = -1200; x < 2400; x += 18) {
    ctx.beginPath(); ctx.moveTo(x, 360); ctx.lineTo(x + 70, 430); ctx.moveTo(x + 70, 360); ctx.lineTo(x, 430); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.strokeStyle = '#8a9099';
  ctx.beginPath(); ctx.moveTo(-1200, 360); ctx.lineTo(2400, 360); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = a.sand;
  ctx.beginPath(); ctx.moveTo(-1200, 436); ctx.quadraticCurveTo(600, 420, 2400, 436); ctx.lineTo(2400, 1400); ctx.lineTo(-1200, 1400); ctx.fill();
}

function lotScene(ctx, a) {
  ellipse(ctx, 600, 330, 120, 120, a.sun);
  ctx.fillStyle = a.facade; ctx.fillRect(-60, 220, 1320, 210);
  ctx.fillStyle = '#16a3a3'; ctx.fillRect(-60, 220, 1320, 22);
  ctx.fillStyle = '#d8c6a8'; ctx.fillRect(-60, 404, 1320, 26);
  ctx.textAlign = 'center';
  ctx.fillStyle = a.accent; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.font = '400 58px Impact, "Arial Black", sans-serif';
  ctx.fillText('THE GALLERIA', 600, 300); ctx.strokeText('THE GALLERIA', 600, 300);
  for (const [x, label, color] of [[175, 'PAGER PALACE', '#7a3cff'], [1025, 'CD WAREHOUSE', '#ff7b00']]) {
    rounded(ctx, x - 120, 318, 240, 36, 3, color);
    ctx.fillStyle = '#ffffff'; fitText(ctx, label, x, 344, 220, 22, 'bold', 'Arial');
    ctx.fillStyle = '#2e5e74'; ctx.fillRect(x - 100, 360, 200, 44);
  }
  rounded(ctx, 520, 326, 160, 78, 2, '#2e5e74', '#c0c0c0');
  ctx.strokeStyle = '#c0c0c0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(600, 326); ctx.lineTo(600, 404); ctx.stroke();
  for (const x of [380, 820]) {
    ctx.fillStyle = '#4a4a52'; ctx.fillRect(x - 3, 250, 6, 180);
    rounded(ctx, x - 24, 240, 48, 12, 4, '#4a4a52');
    ellipse(ctx, x, 255, 18, 5, '#fff7c2');
  }
  flatGround(ctx, a.sand);
  ctx.fillStyle = '#ffffff1f'; ctx.fillRect(-1200, 430, 3600, 4);
  ctx.strokeStyle = a.stripe; ctx.lineWidth = 6;
  for (let x = -1140; x < 2400; x += 180) { ctx.beginPath(); ctx.moveTo(x, 445); ctx.lineTo(x - 60, 540); ctx.stroke(); }
  // An abandoned shopping cart, as is tradition.
  ctx.save(); ctx.translate(150, 520); ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 70, 40);
  for (let x = 10; x < 70; x += 12) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 40); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(86, -14); ctx.moveTo(4, 40); ctx.lineTo(10, 56); ctx.lineTo(66, 56); ctx.stroke();
  ellipse(ctx, 14, 60, 5, 5, '#333333'); ellipse(ctx, 62, 60, 5, 5, '#333333');
  ctx.restore();
}

function signpost(ctx, a) {
  ctx.save(); ctx.translate(992, 364); ctx.rotate(-0.07);
  ctx.fillStyle = '#9e8962'; ctx.fillRect(-4, 0, 8, 105);
  rounded(ctx, -90, -31, 180, 64, 5, '#f8f0d9', '#a38d63');
  ctx.textAlign = 'center'; ctx.fillStyle = '#59694e';
  fitText(ctx, a.title, 0, -4, 164, 19);
  fitText(ctx, a.subtitle, 0, 16, 164, 10, 'normal', 'monospace');
  ctx.restore();
}

function groundDetail(ctx, a) {
  if (a.kind !== 'gym') {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = a.kind === 'lot' ? '#d6d6dc' : '#a2875c';
    for (let i = 0; i < 100; i++) {
      const x = (i * 173 + 31) % 1200;
      const y = 451 + ((i * 47) % 228);
      ctx.fillRect(x, y, i % 3 + 1, 1.5);
    }
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#fff5df'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(85, 587); ctx.lineTo(1115, 587); ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#b59874'; ctx.fillRect(0, COURT.ground + 10, 1200, 2);
  ctx.globalAlpha = 1;
}

function background(ctx, arena, time, reduced, theme) {
  const a = arenaPalette(arena, theme);
  const skyGradient = ctx.createLinearGradient(0, 0, 0, 280);
  skyGradient.addColorStop(0, a.skyTop); skyGradient.addColorStop(1, a.sky);
  ctx.fillStyle = skyGradient; ctx.fillRect(-1200, -700, 3600, 1400);
  if (a.kind === 'gym') gymScene(ctx, a);
  else if (a.kind === 'school') schoolScene(ctx, a);
  else if (a.kind === 'lot') lotScene(ctx, a);
  else beachScene(ctx, a, arena, time, reduced);
  signpost(ctx, a);
  groundDetail(ctx, a);
}

function net(ctx) {
  ctx.save();
  const x = COURT.netX;
  ctx.strokeStyle = '#7b846a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 8, COURT.netTop + 7); ctx.lineTo(x - 8, COURT.ground); ctx.moveTo(x + 8, COURT.netTop + 7); ctx.lineTo(x + 8, COURT.ground); ctx.stroke();
  ctx.lineWidth = 1; ctx.globalAlpha = 0.55;
  for (let y = COURT.netTop + 15; y < COURT.ground; y += 12) {
    ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  rounded(ctx, x - 11, COURT.netTop - 1, 22, 9, 3, '#f7f0d8', '#7b846a');
  ellipse(ctx, x, COURT.ground + 3, 23, 5, '#9f886841');
  ctx.restore();
}

function plaid(ctx, base, dark, light, top) {
  ctx.fillStyle = base; ctx.fillRect(-72, top, 144, 12 - top);
  ctx.globalAlpha = 0.32; ctx.fillStyle = dark;
  for (let x = -72; x < 72; x += 16) ctx.fillRect(x, top, 6, 12 - top);
  for (let y = top; y < 12; y += 14) ctx.fillRect(-72, y, 144, 5);
  ctx.globalAlpha = 0.6; ctx.fillStyle = light;
  for (let x = -62; x < 72; x += 16) ctx.fillRect(x, top, 1.5, 12 - top);
  ctx.globalAlpha = 1;
}

function armholes(ctx) {
  ellipse(ctx, -68, -16, 14, 24, '#c39b77'); ellipse(ctx, 68, -16, 14, 24, '#c39b77');
}

function outfitClothes(ctx, outfit) {
  const palettes = {
    shorts: ['#82cfc6', '#fff1bc'], surf: ['#92d7cf', '#b49fdc'],
    tracksuit: ['#bba7ea', '#83ded1'], overalls: ['#829fca', '#f7dcb4'],
    bikini: ['#e9a8c1', '#fff3db'], onepiece: ['#ae9add', '#9cddd3'],
    dress: ['#8fa6cc', '#fbe6be'], roller: ['#f0b5ce', '#a4dcd3'],
  };
  const [base, accent] = palettes[outfit] ?? [];
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 70, Math.PI, Math.PI * 2); ctx.lineTo(-70, 0); ctx.clip();
  if (outfit === 'grunge') {
    plaid(ctx, '#b23a2e', '#1d1d1d', '#f3c623', -30);
    ctx.fillStyle = '#e9e4d8';
    ctx.beginPath(); ctx.moveTo(-15, -31); ctx.lineTo(15, -31); ctx.lineTo(9, 12); ctx.lineTo(-9, 12); ctx.fill();
    ctx.strokeStyle = '#7a1f17'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-15, -31); ctx.lineTo(-9, 12); ctx.moveTo(15, -31); ctx.lineTo(9, 12); ctx.stroke();
  } else if (outfit === 'jersey') {
    ctx.fillStyle = '#5b2a86'; ctx.fillRect(-72, -32, 144, 44);
    armholes(ctx);
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-22, -32); ctx.lineTo(0, -14); ctx.lineTo(22, -32); ctx.stroke();
    ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center';
    unmirroredText(ctx, '99', 0, -1);
  } else if (outfit === 'boyband') {
    ctx.fillStyle = '#f7f7f2'; ctx.fillRect(-72, -30, 144, 42);
    armholes(ctx);
    ctx.fillStyle = '#6fa8dc'; ctx.fillRect(-72, -6, 144, 18);
    for (let t = -1; t <= 1.001; t += 0.2) ellipse(ctx, t * 32, -27 + (1 - t * t) * 12, 3.2, 2.6, '#fffaf0');
  } else if (outfit === 'raver') {
    ctx.fillStyle = '#1e1e24'; ctx.fillRect(-72, -32, 144, 26);
    ctx.fillStyle = '#3c5aa6'; ctx.fillRect(-72, -8, 144, 20);
    ctx.strokeStyle = '#c0c0c0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, -7); ctx.quadraticCurveTo(38, 4, 56, -7); ctx.stroke();
    for (const [color, sag] of [['#39ff14', 12], ['#ff2fd0', 18]]) {
      ctx.strokeStyle = color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-38, -31); ctx.quadraticCurveTo(0, -31 + sag * 2, 38, -31); ctx.stroke();
    }
  } else if (outfit === 'plaid') {
    plaid(ctx, '#f2c830', '#1d1d1d', '#ffffff', -30);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-18, -31); ctx.lineTo(0, -18); ctx.lineTo(-2, -31); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, -31); ctx.lineTo(0, -18); ctx.lineTo(2, -31); ctx.fill();
  } else if (outfit === 'velour') {
    ctx.fillStyle = '#e0569b'; ctx.fillRect(-72, -32, 144, 44);
    ctx.fillStyle = '#ff8cc6'; ctx.fillRect(-72, -32, 144, 4);
    ctx.strokeStyle = '#fff4fa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 0); ctx.stroke();
    ctx.fillStyle = '#fff4fa'; ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center';
    unmirroredText(ctx, '★ BABE ★', 0, -3);
  } else if (outfit === 'babydoll') {
    ctx.fillStyle = '#c9a7e8'; ctx.fillRect(-72, -28, 144, 40);
    for (let x = -60; x <= 60; x += 9) ellipse(ctx, x, -29, 5, 4, '#ffffff');
    for (const [x, y] of [[-44, -12], [-20, -4], [18, -10], [46, -3], [0, -20], [-56, -2]]) {
      for (let i = 0; i < 5; i++) ellipse(ctx, x + Math.cos(i * 1.26) * 3, y + Math.sin(i * 1.26) * 3, 2, 2, '#fff2f8');
      ellipse(ctx, x, y, 1.4, 1.4, '#ffd166');
    }
  } else if (outfit === 'platform') {
    ctx.fillStyle = '#19c3d8'; ctx.fillRect(-72, -30, 144, 14);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-72, -18, 144, 2);
    ctx.fillStyle = '#8d8f6a'; ctx.fillRect(-72, -7, 144, 19);
    rounded(ctx, 28, -4, 20, 9, 2, '#767855');
    ellipse(ctx, 0, -11, 2.5, 2, '#c0c0c0');
  } else if (outfit === 'bikini') {
    ctx.strokeStyle = base; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-42, -34); ctx.lineTo(-28, -12); ctx.moveTo(42, -34); ctx.lineTo(28, -12); ctx.stroke();
    ellipse(ctx, -20, -13, 19, 10, base); ellipse(ctx, 20, -13, 19, 10, base);
    rounded(ctx, -65, -3, 130, 14, 5, base);
    for (const x of [-26, -14, 14, 26]) ellipse(ctx, x, -13, 2, 2, accent);
  } else if (outfit === 'onepiece') {
    rounded(ctx, -37, -27, 74, 40, 13, base);
    ctx.strokeStyle = accent; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-22, -31); ctx.lineTo(-22, -10); ctx.moveTo(22, -31); ctx.lineTo(22, -10); ctx.stroke();
    rounded(ctx, -37, -9, 74, 5, 2, accent);
  } else if (outfit === 'overalls' || outfit === 'dress') {
    ctx.fillStyle = accent; ctx.fillRect(-70, -25, 140, 40);
    rounded(ctx, -30, -26, 60, 28, 7, base);
    ctx.fillStyle = base; ctx.fillRect(-64, -6, 128, 20);
    for (const x of [-25, 25]) {
      rounded(ctx, x - 3, -33, 6, 22, 2, base);
      ellipse(ctx, x, -21, 2.2, 2.2, '#f7df9b');
    }
    rounded(ctx, -12, -19, 24, 12, 3, '#a8bdd9', '#718bae');
    if (outfit === 'dress') {
      ctx.strokeStyle = '#728bad'; ctx.lineWidth = 1;
      for (const x of [-43, -20, 20, 43]) { ctx.beginPath(); ctx.moveTo(x, -5); ctx.lineTo(x * 1.2, 8); ctx.stroke(); }
    }
  } else if (outfit === 'tracksuit' || outfit === 'roller' || outfit === 'surf') {
    ctx.fillStyle = base; ctx.fillRect(-72, -32, 144, 43);
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(-70, -25); ctx.lineTo(0, -12); ctx.lineTo(70, -25); ctx.lineTo(70, -16); ctx.lineTo(0, -2); ctx.lineTo(-70, -16); ctx.fill();
    ctx.fillStyle = outfit === 'surf' ? '#b7a0d4' : '#fcdf9d'; ctx.fillRect(-70, -1, 140, 13);
    if (outfit !== 'surf') { ctx.strokeStyle = '#fff5e9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, 0); ctx.stroke(); }
  } else {
    ctx.fillStyle = base; ctx.fillRect(-72, -19, 144, 30);
    ctx.fillStyle = accent; ctx.fillRect(-72, -21, 144, 5);
    for (const x of [-46, -24, 24, 46]) {
      ellipse(ctx, x, -9, 3, 3, '#fff4d9');
      ctx.fillStyle = '#f7d18a'; ctx.fillRect(x - 1, -14, 2, 10); ctx.fillRect(x - 5, -10, 10, 2);
    }
    ctx.strokeStyle = '#fff9e7'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(-5, -8); ctx.moveTo(0, -17); ctx.lineTo(5, -8); ctx.stroke();
  }
  ctx.restore();
}

function butterfly(ctx, x, y, color, tilt) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  for (const dx of [-1, 1]) { ellipse(ctx, dx * 4, -2, 4, 3.5, color); ellipse(ctx, dx * 3, 3, 3, 2.5, color); }
  ellipse(ctx, 0, 0, 1.2, 4, '#333333');
  ctx.restore();
}

function headAccessory(ctx, outfit) {
  if (outfit === 'overalls') {
    rounded(ctx, -35, -74, 70, 13, 7, '#8cadd2');
    rounded(ctx, -51, -65, 26, 6, 3, '#6c8eb9');
  } else if (outfit === 'onepiece') {
    rounded(ctx, -38, -65, 76, 5, 2, '#9cddd3');
  } else if (outfit === 'dress' || outfit === 'roller') {
    const color = outfit === 'dress' ? '#c1afe8' : '#eaa1bc';
    ellipse(ctx, 39, -61, 8, 5, color); ellipse(ctx, 50, -61, 8, 5, color);
    ellipse(ctx, 44.5, -61, 3, 3, '#fff2ce');
  } else if (outfit === 'grunge') {
    ctx.fillStyle = '#3d5a40'; ctx.beginPath(); ctx.arc(0, -66, 31, Math.PI, Math.PI * 2); ctx.fill();
    rounded(ctx, -35, -71, 70, 11, 5, '#2f4632');
    ellipse(ctx, 0, -99, 7, 6, '#2f4632');
  } else if (outfit === 'jersey') {
    rounded(ctx, -31, -72, 62, 9, 4, '#ffffff');
    rounded(ctx, -31, -69, 62, 3, 1, '#5b2a86');
  } else if (outfit === 'boyband') {
    for (let i = 0; i < 6; i++) {
      const x = -33 + i * 11, peak = -88 - (i % 2) * 7;
      ctx.fillStyle = '#7a5236';
      ctx.beginPath(); ctx.moveTo(x, -62); ctx.lineTo(x + 5.5, peak); ctx.lineTo(x + 11, -62); ctx.fill();
      ctx.fillStyle = '#fff1a8';
      ctx.beginPath(); ctx.moveTo(x + 5.5 - 2.6, peak + 10); ctx.lineTo(x + 5.5, peak); ctx.lineTo(x + 5.5 + 2.6, peak + 10); ctx.fill();
    }
  } else if (outfit === 'raver') {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(-24, -92); ctx.lineTo(24, -92); ctx.lineTo(32, -68); ctx.lineTo(-32, -68); ctx.fill();
    ellipse(ctx, 0, -68, 46, 7, '#ff9f1c');
    rounded(ctx, -30, -76, 60, 4, 2, '#39ff14');
  } else if (outfit === 'plaid') {
    ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -40, 34, Math.PI * 1.17, Math.PI * 1.83); ctx.stroke();
  } else if (outfit === 'velour') {
    for (const x of [-14, 14]) {
      ctx.globalAlpha = 0.85; ellipse(ctx, x, -71, 11, 7, '#ff7eb6'); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, -71, 11, 7, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-3, -72); ctx.lineTo(3, -72); ctx.stroke();
  } else if (outfit === 'babydoll') {
    [[-30, -63, '#ff6fb5', -0.4], [-11, -70, '#39d0c8', -0.1], [11, -70, '#ffd23f', 0.15], [30, -63, '#a66cff', 0.45]]
      .forEach(([x, y, color, tilt]) => butterfly(ctx, x, y, color, tilt));
  } else if (outfit === 'platform') {
    for (const x of [-30, 30]) {
      ellipse(ctx, x, -74, 15, 14, '#8b5a3c');
      ellipse(ctx, x - 4, -78, 5, 4, '#a8755a');
      ellipse(ctx, x, -62, 11, 4, '#ff4fa0');
    }
  }
}

export function drawBeaver(ctx, player, side, outfit, { time = 0, home = false, winner = null, gender = 'boy', mood = 'normal', preview = false } = {}) {
  const facing = side === 0 ? 1 : -1;
  const x = home ? (side === 0 ? 390 : 868) : player.x;
  const y = home ? 571 : player.y;
  // In play the art follows the physics body (drawn for a 70-unit beaver); menus keep their own sizes.
  const scale = home ? (side === 1 ? 1.7 : 1.1) : preview ? 1 : COURT.playerRadius / 70;
  const look = resolveAppearance(gender, outfit).outfit;
  ellipse(ctx, x, (preview ? y : COURT.ground) + 7, 64 * scale, 8 * scale, '#80635222');
  ctx.save(); ctx.translate(x, y); ctx.scale(scale * facing, scale);
  const bounce = home ? Math.sin(time * 1.5) * 2 : 0;
  ctx.translate(0, bounce);
  ctx.save(); ctx.translate(-64, -16); ctx.rotate(-0.40);
  const tail = ctx.createLinearGradient(-30, -30, 15, 30);
  tail.addColorStop(0, '#b59880'); tail.addColorStop(1, '#8b6a58');
  ellipse(ctx, -8, 0, 21, 32, tail);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(-8, 0, 21, 32, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = '#f7e2cb45'; ctx.lineWidth = 1;
  for (let i = -50; i < 50; i += 13) {
    ctx.beginPath(); ctx.moveTo(-34, i); ctx.lineTo(17, i + 38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(17, i); ctx.lineTo(-34, i + 38); ctx.stroke();
  }
  ctx.restore(); ctx.restore();
  ellipse(ctx, -43, -57, 13, 14, '#c8a183'); ellipse(ctx, 43, -57, 13, 14, '#c8a183');
  ellipse(ctx, -43, -58, 7, 8, '#f0c6b4'); ellipse(ctx, 43, -58, 7, 8, '#f0c6b4');
  const fur = ctx.createRadialGradient(-20, -53, 3, 0, -18, 85);
  fur.addColorStop(0, '#f0d8b7'); fur.addColorStop(0.65, '#d9b38e'); fur.addColorStop(1, '#bd916c');
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.arc(0, 0, 70, Math.PI, Math.PI * 2); ctx.lineTo(70, 0); ctx.quadraticCurveTo(0, 14, -70, 0); ctx.fill();
  ellipse(ctx, 0, -28, 49, 33, '#f2dbbe');
  ellipse(ctx, -37, 1, 18, 7, '#c09a7d'); ellipse(ctx, 37, 1, 18, 7, '#c09a7d');
  outfitClothes(ctx, look);
  ellipse(ctx, -53, -19, 10, 7, '#e2bc96'); ellipse(ctx, 53, -19, 10, 7, '#e2bc96');
  ellipse(ctx, -38, -37, 9, 5, '#eeafb099'); ellipse(ctx, 38, -37, 9, 5, '#eeafb099');
  const happy = mood === 'happy' || winner === side;
  const blink = !preview && time % 4.4 > 4.27;
  for (const ex of [-22, 22]) {
    if (happy || blink) {
      ctx.strokeStyle = '#59483f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ex - 6, -47); ctx.quadraticCurveTo(ex, happy ? -56 : -44, ex + 6, -47); ctx.stroke();
    } else {
      ellipse(ctx, ex, -49, 8, 10, '#453d3b');
      ellipse(ctx, ex + 2, -51, 5, 7, '#655451');
      ellipse(ctx, ex - 1, -54, 3.5, 3.5, '#fffaf1');
      ellipse(ctx, ex + 4, -47, 1.7, 1.7, '#fffaf1');
    }
  }
  ellipse(ctx, -8, -31, 13, 9, '#fff0d9'); ellipse(ctx, 8, -31, 13, 9, '#fff0d9');
  ellipse(ctx, 0, -35, 5, 3.5, '#77584b');
  ctx.strokeStyle = '#896657'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, -26); ctx.quadraticCurveTo(0, mood === 'sad' ? -34 : -18, 9, -26); ctx.stroke();
  if (mood !== 'sad') {
    rounded(ctx, -6, -26, 5.5, 8, 2, '#fffcf1'); rounded(ctx, 0.5, -26, 5.5, 8, 2, '#fffcf1');
  } else ellipse(ctx, 31, -35, 2, 4, '#9acccf');
  ctx.strokeStyle = '#af8b702e'; ctx.lineWidth = 1;
  for (const dx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dx * 33, -29); ctx.lineTo(dx * 43, -30); ctx.moveTo(dx * 33, -25); ctx.lineTo(dx * 44, -23); ctx.stroke();
  }
  headAccessory(ctx, look);
  if (winner === side) {
    ctx.strokeStyle = '#f5d483'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-75, -72); ctx.lineTo(-87, -86); ctx.moveTo(60, -80); ctx.lineTo(70, -99); ctx.stroke();
  }
  ctx.restore();
}

export function drawCharacterPreview(ctx, width, height, gender, outfit, arena, theme = 'retro') {
  ctx.clearRect(0, 0, width, height);
  rounded(ctx, 0, 0, width, height, 12, arenaPalette(arena, theme).sky);
  const k = height / 150;
  ellipse(ctx, width * 0.8, height * 0.23, 17 * k, 17 * k, '#fff2c5');
  // Leave headroom for tall accessories such as frosted tips and bucket hats.
  ctx.save(); ctx.translate(width / 2, height - 18 * k); ctx.scale(1.3 * k, 1.3 * k);
  drawBeaver(ctx, { x: 0, y: 0 }, 0, outfit, { gender, preview: true });
  ctx.restore();
}

export function drawArenaPreview(ctx, width, height, arena, theme = 'retro') {
  ctx.save(); ctx.scale(width / COURT.width, height / COURT.height);
  background(ctx, arena, 0, true, theme); net(ctx);
  ctx.restore();
}

function ball(ctx, b, time, theme) {
  ellipse(ctx, b.x, COURT.ground + 6, Math.max(5, 19 - (COURT.ground - b.y) / 35), 4, '#725f4930');
  if (b.knuckle) {
    // Rainbow halo plus orbiting sparkles while the Knuckle-Beaver path is active.
    ctx.save();
    const pulse = 1 + Math.sin(time * 30) * 0.12;
    const glow = ctx.createRadialGradient(b.x, b.y, COURT.ballRadius * 0.6, b.x, b.y, COURT.ballRadius * 2.4 * pulse);
    glow.addColorStop(0, theme === 'modern' ? '#b48cffaa' : '#ff00ccaa'); glow.addColorStop(1, '#00e5ff00');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(b.x, b.y, COURT.ballRadius * 2.4 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = theme === 'modern' ? '#6b4fd8' : '#ffff00'; ctx.font = 'bold 16px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const angle = time * 9 + i * 2.1;
      ctx.fillText('✦', b.x + Math.cos(angle) * 34, b.y + Math.sin(angle) * 34);
    }
    ctx.restore();
  }
  ctx.save(); ctx.translate(b.x, b.y);
  // Spin follows sideways travel, so a straight-up toss doesn't spin; menus keep a lazy idle spin.
  ctx.rotate(b.x / (COURT.ballRadius * 2) + (b.knuckle ? time * 7 : b.idle ? time * 1.1 : 0));
  ctx.beginPath(); ctx.arc(0, 0, COURT.ballRadius, 0, Math.PI * 2); ctx.fillStyle = '#fff4d8'; ctx.fill(); ctx.clip();
  const panels = theme === 'modern' ? ['#e9a8c1', '#9cddd3', '#f3d683'] : ['#ff2fb4', '#00c8e8', '#ffe600'];
  panels.forEach((color, i) => {
    ctx.save(); ctx.rotate(i * 2.1); ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-2, -18); ctx.bezierCurveTo(21, -9, 12, 10, 3, 18); ctx.lineTo(16, 18); ctx.lineTo(26, -24); ctx.fill(); ctx.restore();
  });
  ctx.restore();
  ctx.strokeStyle = '#786f5855'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, COURT.ballRadius, 0, Math.PI * 2); ctx.stroke();
}

export function drawScene(ctx, width, height, state, settings, time, home = false, reduced = false) {
  ctx.clearRect(0, 0, width, height);
  const theme = settings.theme ?? 'retro';
  const a = arenaPalette(settings.arena, theme);
  const scale = Math.min(width / COURT.width, height / COURT.height);
  const offsetY = (height - COURT.height * scale) / 2;
  const letterbox = ctx.createLinearGradient(0, offsetY, 0, offsetY + 280 * scale);
  letterbox.addColorStop(0, a.skyTop); letterbox.addColorStop(1, a.sky);
  ctx.fillStyle = letterbox;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate((width - COURT.width * scale) / 2, offsetY);
  ctx.scale(scale, scale);
  background(ctx, settings.arena, time, reduced, theme);
  net(ctx);
  for (let side = 0; side < 2; side++) {
    const mood = state.phase === 'point' ? (state.server === side ? 'happy' : 'sad') : 'normal';
    drawBeaver(ctx, state.players[side], side, side === 0 ? settings.outfitLeft : settings.outfitRight,
      { time: reduced ? 0 : time, home, winner: state.winner, gender: side === 0 ? settings.genderLeft : settings.genderRight, mood });
    const p = state.players[side];
    if (!home && state.secretMove && p.armedUntil >= (state.clock ?? 0)) {
      ctx.save();
      ctx.font = 'bold 34px Arial'; ctx.textAlign = 'center';
      ctx.fillStyle = theme === 'modern' ? '#6b4fd8' : '#ff00cc';
      ctx.fillText('✦', p.x + Math.sin(time * 14) * 6, p.y - COURT.playerRadius * 1.7);
      ctx.restore();
    }
  }
  ball(ctx, home ? { x: 778, y: 340, idle: true } : state.ball, reduced ? 0 : time, theme);
  ctx.restore();
}
