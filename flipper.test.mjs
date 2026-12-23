import test from 'node:test';
import assert from 'node:assert/strict';
import {create} from './flipper.mjs';

function run(keys,seconds=45) {
  const events=[];
  const game=create({duo:true,sound:e=>events.push(e)});
  for(let i=0;i<120*seconds;i++) game.step(1/120,keys(i));
  return {game,events};
}
const rest=[];
const play=i=>[i%40<13,false,i%43<13];

test('Le lanceur sert à nouveau, tenir les batteurs ne marque aucun point',()=>{
  const {game,events}=run(()=>[rest,[true,false,true]]);
  assert.ok(events.filter(e=>e==='bad').length>4);
  assert.deepEqual(game.scores,[0,0]);
});
test('Un bon renvoi allume les cibles et peut décrocher le jackpot',()=>{
  const {game,events}=run(i=>[play(i),rest]);
  assert.ok(game.scores[0]>500);
  assert.equal(game.scores[0]%50,0);
  assert.equal(game.scores[1],0);
  assert.ok(events.includes('bonus'));
});
test('Les deux scènes sont équitables, indépendantes et figées après 45 s',()=>{
  const {game}=run(i=>[play(i),play(i)]);
  assert.equal(game.scores[0],game.scores[1]);
  assert.ok(game.scores[0]>0);
  assert.equal(game.done,true);
  assert.equal(game.remaining,0);
  const end=game.scores.slice();
  game.step(1/120,[[true],rest]);
  assert.deepEqual(game.scores,end);
});
