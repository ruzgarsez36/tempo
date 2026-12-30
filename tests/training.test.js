import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,upgradeState,validateState} from '../src/store.js';
import {exercises} from '../src/exercises.js';
import {programRating} from '../src/difficulty.js';
import {setProgramRater,settleToday,settlePast,finishWorkout,streak,totalXp,questsFor,recordFact,claimQuest,bossInfo,statBonus,RECORD_XP,REST_XP} from '../src/hunter.js';
import {todayWorkout,sessionOf,calendarStatus,nextSession,missedSession,isPlannedRest,weekStats,setsByGroup,estimateMinutes,trainingDays,missedPlanWeeks,DONE_RATIO} from '../src/training.js';
import {installComebackPlan} from '../src/comeback.js';
const byId=new Map(exercises.map(e=>[e.id,e]));
setProgramRater(p=>programRating(p,id=>byId.get(id)));
const DAY='2026-12-29';                                      // Tuesday
const base=()=>{const s=emptyState();s.programs=[{id:'p',name:'Sırt',days:[2,4],time:'18:00',notify:true,startDate:'2026-12-01',exercises:[{id:'lat-pulldown',sets:5,reps:'8–12',rest:90},{id:'cable-curl',sets:5,reps:'8–12',rest:60}]}];return s;};
const doSets=(s,date,n,kg=50)=>{let left=n;for(const e of s.programs[0].exercises)for(let i=0;i<e.sets&&left>0;i++,left--){const k=`${date}:p:${e.id}:${i}`;s.completed[k]=true;s.logs[k]={kg,reps:10};}};

test('today: planned, active, finished, short and rest are told apart',()=>{
  const s=base();assert.equal(todayWorkout(s,DAY).kind,'planned');
  doSets(s,DAY,3);assert.equal(todayWorkout(s,DAY).kind,'active');
  doSets(s,DAY,10);assert.equal(todayWorkout(s,DAY).kind,'done');
  const short=base();doSets(short,DAY,4);short.sessions[`${DAY}:p`]={start:1,end:2,done:4,total:10};assert.equal(todayWorkout(short,DAY).kind,'short');
  assert.equal(todayWorkout(base(),'2026-12-30').kind,'rest');
  const free=base();free.programs[0].days=[];assert.equal(todayWorkout(free,DAY).kind,'free');
  assert.equal(todayWorkout(emptyState(),DAY).kind,'none');
});
test('70% of the sets is enough, less is not, and later edits do not rewrite the past',()=>{
  const s=base();doSets(s,DAY,Math.ceil(10*DONE_RATIO));settleToday(s,DAY);
  const r=finishWorkout(s,DAY,s.programs[0],[],1000);assert.ok(r.earned>0);assert.equal(sessionOf(s,DAY,s.programs[0]).finished,true);
  s.programs[0].exercises[0].sets=10;assert.deepEqual([sessionOf(s,DAY,s.programs[0]).done,sessionOf(s,DAY,s.programs[0]).total],[7,10]);
  const low=base();doSets(low,DAY,6);settleToday(low,DAY);assert.equal(finishWorkout(low,DAY,low.programs[0]).earned,0);
});
test('rewards arrive on their own and only once',()=>{
  const s=base();s.water[DAY]=5000;doSets(s,DAY,10);
  const first=settleToday(s,DAY);assert.deepEqual(s.hunter.days[DAY].claims.sort(),['checkin','hydrate','main']);assert.ok(first.earned>150);
  const xp=totalXp(s.hunter);assert.equal(settleToday(s,DAY).earned,0);assert.equal(finishWorkout(s,DAY,s.programs[0]).earned,0);assert.equal(totalXp(s.hunter),xp);
});
test('a workout after choosing rest pays the difference; planned rest days count by themselves',()=>{
  const s=base();settleToday(s,DAY);recordFact(s.hunter,DAY,'rest');settleToday(s,DAY);
  assert.equal(s.hunter.days[DAY].xp.main,REST_XP);
  doSets(s,DAY,10);finishWorkout(s,DAY,s.programs[0]);assert.ok(s.hunter.days[DAY].xp.main>REST_XP);assert.ok(!s.hunter.days[DAY].facts.includes('rest'));
  settleToday(s,'2026-12-30');assert.ok(s.hunter.days['2026-12-30'].claims.includes('main'));assert.equal(isPlannedRest(s,'2026-12-30'),true);
});
test('yesterday’s finished but unclosed workout is paid the next day',()=>{
  const s=base();settleToday(s,DAY);doSets(s,DAY,10);settleToday(s,'2026-12-30');
  assert.ok(settlePast(s,'2026-12-30').earned>0);assert.ok(s.hunter.days[DAY].claims.includes('main'));assert.equal(settlePast(s,'2026-12-30').earned,0);
});
test('the streak survives planned rest days without opening the app, and breaks on a missed workout',()=>{
  const s=base();settleToday(s,DAY);doSets(s,DAY,10);settleToday(s,DAY);
  doSets(s,'2026-12-31',10);settleToday(s,'2026-12-31');assert.equal(streak(s,'2026-12-31'),2);
  settleToday(s,'2027-01-06');settlePast(s,'2027-01-06');assert.equal(streak(s,'2027-01-06'),1);      // Tuesday the 5th was missed
});
test('closed-app rest days are recorded until the first missed workout, so a new plan cannot break the streak',()=>{
  const s=base();settleToday(s,DAY);doSets(s,DAY,10);settleToday(s,DAY);
  settlePast(s,'2026-12-31');settleToday(s,'2026-12-31');doSets(s,'2026-12-31',10);settleToday(s,'2026-12-31');
  assert.deepEqual(s.hunter.days['2026-12-30'].claims,['main']);assert.equal(streak(s,'2026-12-31'),3);
  s.programs[0].startDate='2026-12-31';assert.equal(streak(s,'2026-12-31'),3);
  settlePast(s,'2027-02-01');assert.ok(s.hunter.days['2027-01-04']);assert.ok(!s.hunter.days['2027-01-06']);      // nothing after the missed Tuesday
});
test('stat points raise the XP of their own area',()=>{
  const s=base(),before=questsFor(s,DAY).find(q=>q.id==='main').xp;s.hunter.points.power=20;
  assert.equal(statBonus(20),10);assert.equal(questsFor(s,DAY).find(q=>q.id==='main').xp,Math.round(before*1.1));
});
test('quests can be claimed once and clear the weekly gate when enough days are done',()=>{
  const s=base();for(const d of ['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01']){settleToday(s,d);doSets(s,d,10);settleToday(s,d);}
  assert.equal(bossInfo(s.hunter,'2027-01-01').defeated,true);
  recordFact(s.hunter,'2027-01-01','drill');assert.ok(claimQuest(s,'2027-01-01','drill').earned>0);assert.throws(()=>claimQuest(s,'2027-01-01','drill'));
  finishWorkout(s,'2027-01-01',s.programs[0],['lat-pulldown']);const xp=totalXp(s.hunter);finishWorkout(s,'2027-01-01',s.programs[0],['lat-pulldown']);assert.equal(totalXp(s.hunter),xp);assert.equal(s.hunter.records.length*RECORD_XP,RECORD_XP);
});
test('calendar, next and missed sessions',()=>{
  const s=base();doSets(s,DAY,10);
  const m=calendarStatus(s,['2026-12-22','2026-12-28',DAY,'2026-12-31'],'2026-12-30');assert.deepEqual([...m.values()],['missed','rest','done','planned']);
  assert.equal(nextSession(s,DAY).date,'2026-12-31');
  assert.equal(missedSession(s,'2027-01-01').date,'2026-12-31');doSets(s,'2027-01-01',2);assert.equal(missedSession(s,'2027-01-01'),null);
});
test('weekly numbers count every workout once',()=>{
  const s=base();doSets(s,DAY,10,50);const w=weekStats(s,DAY);assert.deepEqual([w.workouts,w.planned,w.sets,w.volume],[1,2,10,5000]);
  assert.deepEqual(setsByGroup(s,DAY,id=>byId.get(id)?.group).map(g=>[g.group,g.done,g.planned]),[['Sırt',5,10],['Kol',5,10]]);
  assert.ok(estimateMinutes(s.programs[0].exercises)>=20);
  assert.equal(estimateMinutes([{id:'x',sets:1,reps:'15 dk',rest:0}]),20);
});
test('mostly missed plan weeks are counted back to the last good one',()=>{
  let n=0;const s=installComebackPlan(emptyState(),()=>`p${++n}`,'2026-12-14'),train=(p,date)=>{s.completed[`${date}:${p.id}:${p.exercises[0].id}:0`]=true;};
  assert.equal(missedPlanWeeks(s,'2026-12-15'),0);assert.equal(missedPlanWeeks(s,'2026-12-21'),1);assert.equal(missedPlanWeeks(s,'2027-01-04'),3);
  s.programs.slice(0,2).forEach((p,i)=>train(p,`2026-12-1${5+i}`));
  assert.equal(missedPlanWeeks(s,'2026-12-21'),0);assert.equal(missedPlanWeeks(s,'2027-01-04'),2);
  train(s.programs[0],'2027-01-05');assert.equal(missedPlanWeeks(s,'2027-01-06'),0);      // back in the gym this week
});
test('training days come from the profile, else from the current programs',()=>{
  const s=base();assert.deepEqual(trainingDays(s),[2,4]);s.profile.trainingDays=[1,3,5];assert.deepEqual(trainingDays(s),[1,3,5]);assert.equal(trainingDays(emptyState()),null);
});
test('an old save opens: body data is linked, history is frozen, nothing is lost, and it can be saved again',()=>{
  const s=base();delete s.sessions;delete s.weights;Object.assign(s.profile,{height:'190',age:'27',weight:'74'});Object.assign(s.nutrition,{weight:'75.5'});doSets(s,'2026-12-24',10);
  const old=validateState(JSON.parse(JSON.stringify(s))),done=structuredClone(old.completed);
  assert.equal(upgradeState(old,DAY),true);assert.equal(old.profile.weight,'75.5');assert.equal(old.nutrition.height,'190');assert.deepEqual(old.weights,{[DAY]:75.5});
  assert.deepEqual([old.sessions['2026-12-24:p'].done,old.sessions['2026-12-24:p'].total],[10,10]);assert.deepEqual(old.completed,done);
  assert.deepEqual(validateState(JSON.parse(JSON.stringify(old))),old);assert.equal(upgradeState(old,DAY),false);
});
