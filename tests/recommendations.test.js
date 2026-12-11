import test from 'node:test';
import assert from 'node:assert/strict';
import {exercises} from '../src/exercises.js';
import {recommendPlan,goals} from '../src/recommendations.js';
import {emptyState,validateState,agendaFor} from '../src/store.js';
const profile={...emptyState().profile,age:28,height:175,weight:75};
const byId=new Map(exercises.map(e=>[e.id,e]));

test('260 unique exercises have complete offline form guides',()=>{
  assert.equal(exercises.length,260);assert.equal(byId.size,260);
  for(const e of exercises){assert.match(e.id,/^[a-z0-9-]+$/);assert.ok(e.name&&e.group&&e.equipment);assert.ok(['Başlangıç','Orta','İleri'].includes(e.level));assert.ok(e.steps.length>=3);assert.ok(e.steps.every(s=>s.length>=20));assert.ok(e.tips.length&&e.mistakes.length&&e.breathing);}
});
test('all preference combinations produce valid, equipment-aware weekly plans',()=>{
  for(const equipment of ['gym','home','bodyweight'])for(const experience of ['Başlangıç','Orta','İleri'])for(const goal of goals)for(const daysPerWeek of [2,3,4,5])for(const intensity of ['Hafif','Orta','Yoğun'])for(const sessionMinutes of [30,45,60]){
    const p={...profile,equipment,experience,goal,daysPerWeek,intensity,sessionMinutes};
    const plan=recommendPlan(p);assert.equal(plan.workouts.length,daysPerWeek);assert.equal(new Set(plan.workouts.map(w=>w.days[0])).size,daysPerWeek);
    const state=emptyState();state.profile=p;state.programs=plan.workouts.map((w,i)=>({...w,id:`plan-${i}`,startDate:'2026-11-30'}));validateState(state,new Set(byId.keys()));
    for(const w of plan.workouts){assert.ok(w.exercises.length>=3);for(const e of w.exercises){const movement=byId.get(e.id);assert.ok(movement);if(equipment==='bodyweight')assert.equal(movement.equipment,'Vücut ağırlığı');if(equipment==='home')assert.ok(['Vücut ağırlığı','Bant','Dambıl'].includes(movement.equipment));if(experience==='Başlangıç'){assert.equal(movement.level,'Başlangıç');assert.ok(e.sets<=2);}}}
  }
});
test('goals change prescription; conditioning adds cardio',()=>{
  const base={...profile,experience:'Orta',daysPerWeek:3};
  const strength=recommendPlan({...base,goal:'Güçlenmek'}),muscle=recommendPlan({...base,goal:'Kas geliştirmek'}),cardio=recommendPlan({...base,goal:'Kondisyon artırmak'});
  assert.notDeepEqual(strength.workouts[0].exercises,muscle.workouts[0].exercises);
  assert.ok(cardio.workouts.some(w=>w.exercises.some(e=>byId.get(e.id).group==='Kardiyo')));
});
test('old profiles retain data and receive compatible planning defaults',()=>{
  const old=emptyState();old.profile=profile;delete old.profile.equipment;delete old.profile.daysPerWeek;delete old.profile.sessionMinutes;
  const next=validateState(old);assert.equal(next.profile.daysPerWeek,3);assert.equal(next.profile.equipment,'gym');assert.equal(next.profile.sessionMinutes,45);assert.equal(next.profile.weight,75);
});
test('invalid planning fields and missing adult profile are rejected',()=>{
  for(const patch of [{age:17},{age:''},{height:0},{weight:0},{equipment:'unknown'},{daysPerWeek:6},{sessionMinutes:0}])assert.throws(()=>recommendPlan({...profile,...patch}));
  for(const patch of [{equipment:'unknown'},{daysPerWeek:8},{sessionMinutes:90}]){const s=emptyState();s.profile={...s.profile,...patch};assert.throws(()=>validateState(s));}
});
test('weekly plan joins existing programs and appears on the correct calendar dates',()=>{
  const state=emptyState();const plan=recommendPlan({...profile,daysPerWeek:2});
  state.programs=[{id:'existing',name:'Eski plan',days:[0],time:'10:00',notify:false,exercises:[{id:'dead-bug',sets:2,reps:'8',rest:60}]},...plan.workouts.map((w,i)=>({...w,id:`new-${i}`,startDate:'2026-11-30'}))];
  const valid=validateState(state,new Set(byId.keys()));assert.equal(valid.programs.length,3);
  assert.equal(agendaFor(valid,'2026-11-30')[0].programId,'new-0');assert.equal(agendaFor(valid,'2026-12-03')[0].programId,'new-1');assert.equal(agendaFor(valid,'2026-11-23').length,0);
});
test('another suggestion differs from the first and stays valid',()=>{
  const profile={age:30,height:178,weight:80,daysPerWeek:3,sessionMinutes:45,equipment:'gym',experience:'Başlangıç',goal:'Düzen kazanmak',intensity:'Orta'};
  const a=recommendPlan(profile,0),b=recommendPlan(profile,1);
  assert.notDeepEqual(a.workouts.map(w=>w.exercises.map(e=>e.id)),b.workouts.map(w=>w.exercises.map(e=>e.id)));
  for(const w of b.workouts)assert.equal(new Set(w.exercises.map(e=>e.id)).size,w.exercises.length);
});
test('4-day plans give four different workouts (no repeats)',()=>{
  for(const experience of ['Başlangıç','Orta','İleri'])for(const goal of ['Düzen kazanmak','Kas geliştirmek','Kilo kontrolü'])for(const equipment of ['gym','home','bodyweight']){
    const p=recommendPlan({age:30,height:178,weight:80,daysPerWeek:4,sessionMinutes:45,equipment,experience,goal,intensity:'Orta'});
    assert.equal(p.workouts.length,4);
    const sigs=p.workouts.map(w=>w.exercises.map(e=>e.id).join(','));
    assert.equal(new Set(sigs).size,4,`${experience}/${goal}/${equipment}`);
    for(const w of p.workouts)assert.equal(new Set(w.exercises.map(e=>e.id)).size,w.exercises.length);
  }
});
