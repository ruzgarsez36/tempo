import test from 'node:test';import assert from 'node:assert/strict';
import {comebackPrograms,installComebackPlan,syncWeeks,weekIndex} from '../src/comeback.js';
import {emptyState,validateState} from '../src/store.js';
import {exercises} from '../src/exercises.js';
const ids=new Set(exercises.map(e=>e.id));
let n=0;const uid=()=>`p${++n}`;
test('comeback plan: Tue/Thu/Fri/Sun, valid, ramps weekly',()=>{
  const s=emptyState();s.programs=comebackPrograms(uid,'2026-12-11');
  assert.deepEqual(s.programs.map(p=>p.days[0]),[2,4,5,0]);
  validateState(s,ids);
  const sets=p=>p.exercises.reduce((a,e)=>a+e.sets,0);
  const w1=sets(s.programs[0]);
  assert.equal(syncWeeks(s,'2026-12-11'),false);
  assert.equal(syncWeeks(s,'2026-12-19'),true);
  assert.ok(sets(s.programs[0])>w1);assert.match(s.programs[0].name,/H2/);
  syncWeeks(s,'2027-03-01');assert.equal(s.programs[0].week,5);
  const v=validateState(JSON.parse(JSON.stringify(s)),ids);assert.equal(v.programs[0].weeks.length,6);
  assert.equal(weekIndex({startDate:'2026-12-11'},'2026-12-11'),0);
});

test('sob plan: 4 days, 6 weeks ramp, replaces old plan, all exercises exist',()=>{
  const s=emptyState();
  const next=installComebackPlan(s,uid,'2026-12-21');
  assert.equal(next.programs.length,4);assert.ok(next.programs.every(p=>p.plan==='sob'&&p.weeks.length===6));
  validateState(next,ids);
  assert.equal(syncWeeks(next,'2027-02-15'),true);assert.equal(next.programs[0].week,5);
  const sets=p=>p.exercises.reduce((a,e)=>a+e.sets,0);
  assert.ok(sets(next.programs[0])>sets({exercises:next.programs[0].weeks[0]}));
});
