import test from 'node:test';
import assert from 'node:assert/strict';
import {create} from './fil.mjs';

function run(duo, control, seconds=45, sound=()=>{}) {
  const race=create({duo,random:()=>.4,sound});
  for(let i=0;i<120*seconds;i++) race.step(1/120,control(i/120));
  return race;
}

test('À chacun son saut sur le même parcours',()=>{
  const race=run(true,t=>[[false,false,t>1.2],[]],2);
  assert.ok(race.scores[0]>0);
  assert.equal(race.scores[1],0);
});
test('Tenir la touche ne rejoue pas le saut, un nouvel appui permet le double saut',()=>{
  let jumps=0;
  run(false,t=>[[false,false,t<.25 || (t>.28 && t<.4) || t>.45]],1,s=>{if(s==='jump')jumps++;});
  assert.equal(jumps,2);
});
test('À gestes identiques le duel reste équitable et se termine à 45 secondes',()=>{
  const race=run(true,t=>{
    const keys=[t>2,false,t>1.18&&t<1.38];
    return [keys,keys];
  });
  assert.equal(race.done,true);
  assert.equal(race.scores[0],race.scores[1]);
  assert.ok(race.scores[0]>=20);
  assert.equal(race.remaining,0);
});

test('Une parade après trois étoiles protège un seul choc et conserve le combo',()=>{
  const sounds=[];
  const game=run(false,t=>[[
    (t>3.18&&t<3.72)||(t>8.38&&t<8.93), false,
    (t>=1.2&&t<=1.35)||(t>4.9&&t<5.2)
  ]],10.4,s=>sounds.push(s));
  assert.deepEqual(sounds.filter(s=>s==='hit'||s==='bad'),['hit','bad']);
  // 20 + 30 + 20 puis le linge de la quatrième réussite vaut 30 × 2.
  assert.equal(game.scores[0],130);
});
