import test from 'node:test';import assert from 'node:assert/strict';
import {comebackPrograms,installComebackPlan,syncWeeks,weekIndex,planInfo,stepBack,restartPlan,editComeback,upgradePlan} from '../src/comeback.js';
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
  assert.ok(sets(s.programs[0])>w1);assert.equal(s.programs[0].name,'Sırt A: genişlik + biceps');      // names carry no week number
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

const total=items=>items.reduce((n,e)=>n+e.sets,0),fresh=(date='2026-12-20')=>installComebackPlan(emptyState(),uid,date);
test('weekly back volume stays inside a trainable range and never doubles',()=>{
  const back=new Set(exercises.filter(e=>e.group==='Sırt').map(e=>e.id)),p=fresh().programs;
  const weekly=Array.from({length:6},(_,w)=>p.reduce((n,x)=>n+total(x.weeks[w].filter(e=>back.has(e.id))),0));
  assert.ok(Math.max(...weekly)<=24,weekly.join());assert.ok(weekly.every((n,i)=>!i||n>=weekly[i-1]),weekly.join());
});
test('going back moves the plan, restarting returns to week 1, history stays',()=>{
  let s=fresh();syncWeeks(s,'2027-01-05');assert.equal(planInfo(s,'2027-01-05').week,2);
  s.completed['2027-01-05:p1:lat-pulldown:0']=true;
  s=stepBack(s,'2027-01-05');assert.equal(planInfo(s,'2027-01-05').week,1);assert.equal(s.programs[0].week,1);assert.equal(planInfo(s,'2027-01-11').week,2);
  assert.equal(planInfo(stepBack(s,'2027-01-05',9),'2027-01-05').week,0);
  assert.equal(planInfo(s,'2027-02-07').finished,true);
  s=restartPlan(s,'2027-02-07');const info=planInfo(s,'2027-02-07');assert.deepEqual([info.week,info.finished,info.cycle],[0,false,2]);
  assert.equal(s.completed['2027-01-05:p1:lat-pulldown:0'],true);validateState(JSON.parse(JSON.stringify(s)),ids);
});
test('editing a plan day keeps the later weeks growing',()=>{
  const p=fresh().programs[0],items=structuredClone(p.weeks[1]).slice(1);items[0].sets=5;items.push({id:'hammer-curl',sets:3,reps:'10–12',rest:60});
  const next=editComeback(p,{name:'Sırt günü',exercises:items},'2026-12-29');
  assert.equal(next.name,'Sırt günü');assert.deepEqual(next.weeks[0],p.weeks[0]);assert.deepEqual(next.weeks[1],items);
  assert.ok(!next.weeks[3].some(e=>e.id===p.weeks[0][0].id));assert.ok(next.weeks[3].some(e=>e.id==='hammer-curl'));
  assert.deepEqual(next.weeks[3].find(e=>e.id===items[0].id),p.weeks[3].find(e=>e.id===items[0].id));      // set change is for this week only
});
test('older installs lose the week label in names and get the new recipe only for weeks to come',()=>{
  const s=fresh();for(const p of s.programs){delete p.rev;p.name=`Dönüş H2 · ${p.label}`;p.weeks=p.weeks.map(w=>w.map(e=>({...e,sets:6})));}
  assert.equal(upgradePlan(s,'2026-12-30'),true);const p=s.programs[0];
  assert.equal(p.name,'Sırt A: genişlik + biceps');assert.equal(p.weeks[1][0].sets,6);assert.ok(p.weeks[2][0].sets<6);
  assert.equal(upgradePlan(s,'2026-12-30'),false);
});
