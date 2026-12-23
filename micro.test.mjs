import test from 'node:test';
import assert from 'node:assert/strict';
import {create} from './micro.mjs';

test('La même partition est jouée indépendamment, la touche maintenue ne rejoue pas',()=>{
  const game=create({duo:true});
  for(let i=1;i<=360;i++) game.step(1/120,[[i>=240,i===360,false],[false,i===240,false]]);
  assert.deepEqual(game.scores,[200,0]);
});
test('La précision paie et les appuis multiples ne valident pas la note',()=>{
  const game=create({duo:true});
  for(let i=1;i<=240;i++) game.step(1/120,[[i===228,false,false],[i===240,i===240,true]]);
  assert.deepEqual(game.scores,[60,0]);
});
test('Rideau à 45 secondes, pas de points pour des notes ratées',()=>{
  const game=create({duo:false});
  for(let i=0;i<5400;i++)game.step(1/120,[[false,false,false]]);
  assert.equal(game.done,true);
  assert.equal(game.remaining,0);
  assert.equal(game.scores[0],0);
});

test('Une note dorée bien placée compte double',()=>{
  const game=create({duo:false});
  for(let i=1;i<=600;i++) game.step(1/120,[[false,false,i===600]]);
  assert.equal(game.scores[0],200);
});
