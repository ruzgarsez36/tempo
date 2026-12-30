import test from 'node:test';
import assert from 'node:assert/strict';
import {exercises} from '../src/exercises.js';
import {GROUPS,POPULAR,partsOf,partOf,findMoves,popularMoves,programName} from '../src/catalog.js';
const names=q=>findMoves({q}).map(e=>e.id);
test('every exercise is reachable through a group, and through a part where the group has parts',()=>{
  assert.equal(GROUPS.reduce((n,g)=>n+findMoves({group:g}).length,0),exercises.length);
  for(const g of GROUPS){const parts=partsOf(g);if(parts.length)assert.equal(parts.reduce((n,part)=>n+findMoves({group:g,part}).length,0),findMoves({group:g}).length,g);}
  assert.equal(partOf(exercises.find(e=>e.id==='reverse-curl')),'Ön kol');assert.equal(partOf(exercises.find(e=>e.id==='single-arm-overhead-cable-extension')),'Triceps');
});
test('common moves exist, sit in their group and come first',()=>{
  for(const [group,ids] of Object.entries(POPULAR)){for(const id of ids)assert.equal(exercises.find(e=>e.id===id)?.group,group,id);assert.deepEqual(findMoves({group}).slice(0,ids.length).map(e=>e.id),ids);}
  assert.equal(new Set(popularMoves().map(e=>e.id)).size,GROUPS.length*3);
});
test('everyday words, other spellings and missing Turkish letters find the right moves',()=>{
  for(const [q,id] of [['pazu','dumbbell-curl'],['arka kol','triceps-pushdown'],['triseps','triceps-pushdown'],['BİSEPS','barbell-curl'],['mekik','crunch'],['kanat','lat-pulldown'],['baldir','standing-calf-raise'],['kosu','treadmill-walk'],['sinav','push-up'],['yan omuz','dumbbell-lateral-raise'],['dambil omuz','dumbbell-shoulder-press']])assert.ok(names(q).includes(id),`${q} → ${id}`);
  assert.equal(names('pazu')[0],'dumbbell-curl');assert.deepEqual(names('yokboylebirsey'),[]);
  assert.ok(findMoves({q:'kablo',group:'Sırt'}).every(e=>e.group==='Sırt'));
});
test('a program names itself after its muscles and never repeats a name',()=>{
  assert.equal(programName(['lat-pulldown','lat-pulldown','dumbbell-curl']),'Sırt ve kol');assert.equal(programName(['plank'],['Karın','Karın 2']),'Karın 3');
  assert.equal(programName(['leg-press','plank','push-up','dumbbell-curl']),'Tüm vücut');
});
