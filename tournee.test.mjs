import test from 'node:test';
import assert from 'node:assert/strict';
import {tour, order, levels, stars} from './tournee.mjs';
test('Un tour de piste, six actes différents, trois étoiles par acte',()=>{
  const t=tour(false);
  assert.equal(new Set(order).size,6);
  for(const id of order){
    assert.equal(t.next,id);
    assert.equal(stars(id,0),0);
    t.record(id,[levels[id][2],0]);
    assert.throws(()=>t.record(id,[0,0]));
  }
  assert.equal(t.finished,true);
  assert.deepEqual(t.totals,[18,0]);
});
test('En duo les victoires comptent, même si les jeux ont des barèmes différents',()=>{
  const t=tour(true);
  for(const i of order)t.record(i,i===0?[9000,9000]:i===4?[5000,0]:[1,2]);
  assert.deepEqual(t.totals,[1,4]);
});
