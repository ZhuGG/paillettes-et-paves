import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create} from './avion.mjs';

function run(duration, controls, sound) {
  const g=create({duo:true,random:()=>.4,sound});
  for(let frame=1;frame<=duration*120;frame++) g.step(1/120,controls(frame/120));
  return g;
}

test('Une vrille au bon moment double les points du premier anneau',()=>{
  const game=run(2,t=>[[],[false,t>1.8]]);
  assert.deepEqual(game.scores,[50,100]);
});

test('Le maintien de la vrille ne déclenche pas de vrilles supplémentaires',()=>{
  let rolls=0;
  const game=run(2,()=>[[],[false,true]],event=>{if(event==='jump')rolls++;});
  assert.equal(rolls,1);
  assert.deepEqual(game.scores,[50,50]);
});

test('Deux changements de voie conservent la série',()=>{
  const game=run(5.4,t=>[[],[t>2.91&&t<3.08,false,t>4.47&&t<4.6]]);
  assert.deepEqual(game.scores,[100,180]);
});

test('Une croix coûte 25 points sauf pendant une vrille',()=>{
  const game=run(5.4,t=>[[t>2.91&&t<3.08],[t>2.91&&t<3.08,t>5.1]]);
  assert.deepEqual(game.scores,[85,110]);
});

test('Le parcours est identique en duo et le score est figé après 45 s',()=>{
  const game=run(45,t=>{
    const keys=[t%2<.15,t%1.3<.3,t%2>1.75];
    return [keys,keys];
  });
  assert.equal(game.done,true);
  assert.equal(game.remaining,0);
  assert.equal(game.scores[0],game.scores[1]);
  const final=[...game.scores];
  game.step(1,[[true],[]]);
  assert.deepEqual(game.scores,final);
});
