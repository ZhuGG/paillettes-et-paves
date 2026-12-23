import test from 'node:test';
import assert from 'node:assert/strict';
import {create} from './volley.mjs';

function court(duo = true) {
  const sounds = [];
  const game = create({duo, sound: s => sounds.push(s)});
  function play(ticks, marcel = [], zaza = []) {
    for (let i = 0; i < ticks; i++) game.step(1 / 120, [marcel, zaza]);
  }
  return {game, sounds, play};
}

test('Walking away from the serve costs one point and the next serve waits', () => {
  const {game, play, sounds} = court();
  play(135, [true]);
  assert.deepEqual(game.scores, [0, 1]);
  play(90, [true]);
  assert.deepEqual(sounds, ['good']);
  assert.deepEqual(game.scores, [0, 1]);
});

test('A well-timed jump changes the first return to a smash', () => {
  const grounded = court();
  grounded.play(90);
  assert.deepEqual(grounded.sounds, ['hit']);
  const air = court();
  air.play(36);
  air.play(54, [false, true]);
  assert.deepEqual(air.sounds, ['jump', 'bonus']);
});

test('Both puppets can jump together and holding a button does not auto-jump', () => {
  const {play, sounds} = court();
  play(114, [false, true], [false, true]);
  assert.equal(sounds.filter(s => s === 'jump').length, 2);
});

test('Zaza plays for herself in solo, and ignores second-player keys', () => {
  const a = court(false), b = court(false);
  a.play(120 * 90);
  b.play(120 * 90, [], [true, true]);
  assert.equal(a.game.done, true);
  assert.equal(a.game.scores[1], 5);
  assert.ok(a.sounds.includes('bonus'));
  assert.deepEqual(b.sounds, a.sounds);
});

test('The fifth point ends a local match and later inputs cannot change it', () => {
  const {game, sounds, play} = court();
  play(120 * 90);
  assert.ok(game.done);
  assert.equal(Math.max(...game.scores), 5);
  const result = [...game.scores];
  const count = sounds.length;
  play(1200, [true, true], [false, true, true]);
  assert.deepEqual(game.scores, result);
  assert.equal(sounds.length, count);
});

test('Un smash au sommet du saut arrive avant un smash en montée',()=>{
  const peak=court(), rising=court();
  for(let i=0;i<156;i++){
    peak.play(1,[false,i===18],[true]);
    rising.play(1,[false,i===36],[true]);
  }
  assert.ok(peak.sounds.includes('bonus') && rising.sounds.includes('bonus'));
  assert.deepEqual(peak.game.scores,[1,0]);
  assert.deepEqual(rising.game.scores,[0,0]);
  rising.play(15,[],[true]);
  assert.deepEqual(rising.game.scores,[1,0]);
});
