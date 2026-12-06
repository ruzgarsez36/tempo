import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,validateState} from '../src/store.js';
import {exerciseHistory,lastSession,recordFor,workoutDays} from '../src/progress.js';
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
  add(s,'2026-12-03',0,40,12);assert.equal(recordFor(s,'squat','2026-12-03'),null);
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
