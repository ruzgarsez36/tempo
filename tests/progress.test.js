import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,validateState} from '../src/store.js';
import {exerciseHistory,lastSession,recordFor,workoutDays,nextLoad,loadLabel,weightTrend} from '../src/progress.js';
import {awardRecords,totalXp,RECORD_XP} from '../src/hunter.js';
const add=(s,date,set,kg,reps,done=true)=>{const k=`${date}:p:squat:${set}`;s.completed[k]=done;s.logs[k]={kg,reps};};
test('history counts only completed sets and finds the last session',()=>{
  const s=emptyState();add(s,'2026-12-01',0,40,10);add(s,'2026-12-03',0,45,8);add(s,'2026-12-03',1,100,8,false);
  assert.deepEqual(exerciseHistory(s,'squat').map(h=>h.maxKg),[40,45]);
  assert.equal(lastSession(s,'squat','2026-12-03').maxKg,40);
  assert.equal(workoutDays(s)[0].volume,360);
});
test('a record needs earlier history and a higher value',()=>{
  const s=emptyState();add(s,'2026-12-01',0,40,10);assert.equal(recordFor(s,'squat','2026-12-01'),null);
  add(s,'2026-12-02',0,40,10);assert.equal(recordFor(s,'squat','2026-12-02'),null);
  add(s,'2026-12-03',0,40,12);assert.deepEqual(recordFor(s,'squat','2026-12-03'),{type:'reps',value:12,previous:10,kg:40});
  add(s,'2026-12-04',0,37.5,20);assert.equal(recordFor(s,'squat','2026-12-04'),null);      // lighter with more reps is no record
  add(s,'2026-12-05',0,42.5,8);assert.equal(recordFor(s,'squat','2026-12-05').value,42.5);
});
test('record rewards are granted once, capped per day and survive a backup',()=>{
  const s=emptyState();
  assert.equal(awardRecords(s.hunter,'2026-12-05',['a','b','c','d']).count,3);
  assert.equal(awardRecords(s.hunter,'2026-12-05',['a','d']),null);
  assert.equal(totalXp(s.hunter),3*RECORD_XP);
  add(s,'2026-12-05',0,40,10);
  const restored=validateState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.logs,s.logs);assert.deepEqual(restored.hunter.records,s.hunter.records);
});
test('old backups without logs or records still open, bad logs are rejected',()=>{
  const s=emptyState();delete s.logs;delete s.hunter.records;
  const restored=validateState(s);assert.deepEqual(restored.logs,{});assert.deepEqual(restored.hunter.records,[]);
  assert.throws(()=>validateState({...emptyState(),logs:{'2026-12-05:p:squat:0':{kg:-1,reps:5}}}));
});

const log=(s,id,date,sets)=>sets.forEach(([kg,reps],i)=>{const k=`${date}:p:${id}:${i}`;s.completed[k]=true;s.logs[k]={kg,reps};});
const press={id:'machine-chest-press',equipment:'Makine',group:'Göğüs'},curl={id:'dumbbell-curl',equipment:'Dambıl',group:'Kol'},pull={id:'assisted-pull-up',equipment:'Makine',group:'Sırt'};
test('next load: more weight after full reps, more reps when the jump is too big, less after a bad day',()=>{
  const s=emptyState();
  assert.equal(nextLoad(s,press,'8–12','2026-12-10'),null);
  log(s,press.id,'2026-12-01',[[50,12],[50,12],[50,12]]);
  assert.deepEqual([nextLoad(s,press,'8–12','2026-12-10').kind,nextLoad(s,press,'8–12','2026-12-10').kg],['up',55]);
  log(s,press.id,'2026-12-03',[[50,12],[50,10],[50,9]]);assert.equal(nextLoad(s,press,'8–12','2026-12-10').kind,'same');
  log(s,press.id,'2026-12-05',[[60,5],[60,4],[60,4]]);const down=nextLoad(s,press,'8–12','2026-12-10');assert.deepEqual([down.kind,down.kg],['down',57.5]);
  log(s,curl.id,'2026-12-01',[[8,12],[8,12]]);const reps=nextLoad(s,curl,'10–12','2026-12-10');assert.deepEqual([reps.kind,reps.kg],['reps',8]);      // 8 → 10 kg is +25%
  assert.equal(nextLoad(s,press,'30 sn','2026-12-10'),null);
});
test('on assisted moves less help is progress: records, suggestions and volume follow',()=>{
  const s=emptyState();log(s,pull.id,'2026-12-01',[[30,12],[30,12]]);log(s,pull.id,'2026-12-03',[[25,8],[25,8]]);log(s,pull.id,'2026-12-05',[[35,12]]);
  assert.deepEqual(recordFor(s,pull.id,'2026-12-03'),{type:'kg',value:25,previous:30});
  assert.equal(recordFor(s,pull.id,'2026-12-05'),null);
  assert.equal(workoutDays(s)[0].volume,0);
  const only=emptyState();log(only,pull.id,'2026-12-01',[[30,12],[30,12]]);assert.equal(nextLoad(only,pull,'8–12','2026-12-10').kg,27.5);
});
test('weight boxes appear only where a weight makes sense',()=>{
  assert.equal(loadLabel({id:'x',equipment:'Makine',group:'Kardiyo'},'15 dk'),null);
  assert.equal(loadLabel({id:'plank',equipment:'Vücut ağırlığı',group:'Karın'},'30 sn'),null);
  assert.equal(loadLabel({id:'pull-up',equipment:'Vücut ağırlığı',group:'Sırt'},'6–8'),'ek kg');
  assert.equal(loadLabel(curl,'10–12'),'kg (tek)');assert.equal(loadLabel(pull,'8–12'),'destek kg');
});
test('weekly weight change waits for a week of data',()=>{
  assert.equal(weightTrend({'2026-12-01':74,'2026-12-03':75}).perWeek,null);
  assert.ok(Math.abs(weightTrend({'2026-12-01':74,'2026-12-15':75}).perWeek-.5)<1e-9);
});
