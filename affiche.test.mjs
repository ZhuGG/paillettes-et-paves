import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './affiche.mjs';

const dt = 1 / 120;
function workshop(duo = false) {
  const signs = [0, 1, 2, 1, 2, 0, 2, 0, 1, 2, 1, 0, 0, 2, 2, 1];
  const sounds = [];
  const game = create({
    duo, random: () => (signs.shift() ?? 0) / 3, sound: s => sounds.push(s)
  });
  const held = key => [0, 1, 2].map(n => n === key);
  function tap(left, right) {
    game.step(dt, [held(left), held(right)]);
    game.step(dt, [[], []]);
  }
  return { game, tap, sounds };
}

test('A complete poster scores once, perfect streaks cap at ×4 and the fifth print is doubled', () => {
  const { game, tap, sounds } = workshop();
  for (const [sequence, total] of [
    [[0, 1, 2], 30], [[1, 2, 0], 90], [[2, 0, 1], 180], [[2, 1, 0], 300], [[0, 2, 2, 1], 620]
  ]) {
    for (const sign of sequence) tap(sign);
    assert.deepEqual(game.scores, [total, 0]);
  }
  assert.equal(sounds.at(-1), 'bonus');
});

test('Two players get the same roll even when one is ahead, mistakes only break their own streak', () => {
  const { game, tap } = workshop(true);
  tap(0, 0);
  tap(1, 1);
  tap(2);
  tap(1, 2);
  tap(2, 1);
  tap(0, 0); // Right player misses the star after the triangle.
  assert.deepEqual(game.scores, [90, 30]);
  tap(2, 2);
  tap(0, 0);
  tap(1);
  assert.deepEqual(game.scores, [180, 60]);
});

test('A held key and a simultaneous chord do not print extra symbols', () => {
  const { game, sounds } = workshop();
  for (let i = 0; i < 10; i++) game.step(dt, [[true, false, false]]);
  game.step(dt, [[false, true, true]]);
  assert.deepEqual(sounds, ['hit', 'bad']);
  game.step(dt, [[]]);
  game.step(dt, [[false, true, false]]);
  game.step(dt, [[false, true, true]]); // Pressing a new key before releasing the old one is OK.
  assert.equal(game.scores[0], 30);
});

test('End of the timed round freezes both inputs and the clock', () => {
  const { game, sounds, tap } = workshop(true);
  for (let i = 0; i < 45 * 120 - 1; i++) game.step(dt, [[], []]);
  assert.equal(game.done, false);
  game.step(dt, [[], []]);
  assert.equal(game.done, true);
  tap(0, 0);
  assert.equal(game.remaining, 0);
  assert.deepEqual(sounds, []);
});
