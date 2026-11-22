import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS, OUTFITS, resolveAppearance, arenaPalette, drawScene, drawCharacterPreview, drawArenaPreview } from '../art.js';
import { RetroAudio } from '../audio.js';
import { QUIPS, pickQuips } from '../quips.js';

test('switching Boy/Girl wardrobes resets incompatible outfits, but preserves compatible choices', () => {
  assert.deepEqual(resolveAppearance('boy', 'bikini'), { gender: 'boy', outfit: 'shorts' });
  assert.deepEqual(resolveAppearance('girl', 'overalls'), { gender: 'girl', outfit: 'bikini' });
  assert.deepEqual(resolveAppearance('girl', 'dress'), { gender: 'girl', outfit: 'dress' });
  assert.deepEqual(resolveAppearance('boy', 'tracksuit'), { gender: 'boy', outfit: 'tracksuit' });
  assert.deepEqual(resolveAppearance('girl', 'deleted-outfit'), { gender: 'girl', outfit: 'bikini' });
});

class RecordingAudio extends RetroAudio {
  constructor() {
    super();
    this.context = { currentTime: 10 };
    this.notes = [];
  }
  note(...args) { this.notes.push(args); }
}

test('game effects play with music off and distinguish clean returns from failed hits', () => {
  const audio = new RecordingAudio();
  assert.equal(audio.enabled, false);
  audio.effect('return');
  const success = audio.notes.splice(0);
  audio.effect('net');
  const failure = audio.notes.splice(0);
  assert.ok(success.length > 0 && failure.length > 0);
  assert.ok(success[1][0] > success[0][0], 'Successful return should chime upwards.');
  assert.ok(failure.every(n => n[6] < n[0]), 'Net failure should bend downwards.');
  audio.effect('miss');
  assert.ok(audio.notes[2][0] < audio.notes[0][0], 'Miss should have a distinct descending jingle.');
});

test('muting game sounds or pausing stops effects independently of music', () => {
  const audio = new RecordingAudio();
  audio.effectsEnabled = false;
  audio.enabled = true;
  audio.effect('jump');
  assert.equal(audio.notes.length, 0);
  audio.effectsEnabled = true;
  audio.active = false;
  audio.effect('hit');
  assert.equal(audio.notes.length, 0);
  audio.active = true;
  audio.effect('jump');
  assert.equal(audio.notes.length, 1);
});

test('point banter follows the matchup: bro talk, flirty boy/girl, girl talk', () => {
  assert.equal(pickQuips('boy', 'boy').matchup, 'bro');
  assert.equal(pickQuips('girl', 'girl').matchup, 'girls');
  assert.equal(pickQuips('boy', 'girl').matchup, 'flirty');
  assert.equal(pickQuips('girl', 'boy').matchup, 'flirty');
  const mixed = pickQuips('girl', 'boy', 1);
  assert.equal(mixed.win, QUIPS.flirty.girl.win[1]);
  assert.equal(mixed.lose, QUIPS.flirty.boy.lose[1]);
  assert.equal(pickQuips('boy', 'boy', 13).win, QUIPS.bro.win[13 % QUIPS.bro.win.length]);
});

function recordingContext() {
  const bad = [];
  const gradient = { addColorStop: (_, color) => { if (typeof color !== 'string') bad.push(`stop ${color}`); } };
  const target = { font: '10px Arial', bad };
  return new Proxy(target, {
    get(obj, key) {
      if (key in obj) return obj[key];
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      if (key === 'measureText') return text => ({ width: text.length * parseFloat(/(\d+)px/.exec(obj.font)?.[1] ?? 10) * 0.6 });
      if (key === 'getTransform') return () => ({ a: 1 });
      return () => {};
    },
    set(obj, key, value) {
      if ((key === 'fillStyle' || key === 'strokeStyle') && typeof value !== 'string' && typeof value !== 'object') bad.push(`${key}=${value}`);
      obj[key] = value;
      return true;
    },
  });
}

test('every arena, theme and outfit renders with defined colours', () => {
  assert.equal(OUTFITS.boy.length, 8);
  assert.equal(OUTFITS.girl.length, 8);
  assert.ok(['club', 'school', 'parking'].every(id => ARENAS[id]), 'Club, school pit and parking lot venues exist.');
  assert.doesNotMatch(ARENAS.dialup.title, /wi-?fi/i);
  for (const theme of ['retro', 'modern']) {
    for (const arena of Object.keys(ARENAS)) {
      const ctx = recordingContext();
      drawArenaPreview(ctx, 300, 175, arena, theme);
      for (const [gender, outfits] of Object.entries(OUTFITS)) {
        for (const { id } of outfits) {
          drawCharacterPreview(ctx, 300, 150, gender, id, arena, theme);
          drawScene(ctx, 1200, 700, { phase: 'rally', players: [{ x: 300, y: 580 }, { x: 900, y: 580 }], ball: { x: 600, y: 200 }, winner: null },
            { arena, theme, genderLeft: gender, genderRight: gender, outfitLeft: id, outfitRight: id }, 1);
        }
      }
      assert.deepEqual(ctx.bad, [], `${arena}/${theme} used undefined colours`);
    }
  }
});

test('modern theme softens arena colours but keeps the 90s palette as default', () => {
  assert.equal(arenaPalette('dialup').sky, ARENAS.dialup.sky);
  const modern = arenaPalette('dialup', 'modern');
  assert.match(modern.sea, /^#[0-9a-f]{6}$/);
  assert.notEqual(modern.sea, ARENAS.dialup.sea);
  assert.equal(modern.title, ARENAS.dialup.title);
});
