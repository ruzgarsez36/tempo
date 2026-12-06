import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,validateState,completion} from '../src/store.js';
import {emptyHunter,ensureDay,levelInfo,xpForLevel,totalXp,recordFact,claimQuest,questsFor,sideQuest,bossInfo,spendPoint,validateHunter,weekKey} from '../src/hunter.js';
const day='2026-12-01';
const start=(date=day)=>{const s=emptyState();ensureDay(s.hunter,date);return s;};
const earn=(s,date,fact)=>{recordFact(s.hunter,date,fact,'Bugün iyi bir adım attım.');return claimQuest(s,date,fact==='rest'?'main':fact);};
test('legacy fitness backup gains a fresh character without changing fitness history',()=>{
  const s=emptyState();delete s.hunter;s.water[day]=1250;s.completed[`${day}:old-program:squat:1`]=true;
  const restored=validateState(s);assert.deepEqual(restored.hunter,emptyHunter());assert.deepEqual(restored.water,s.water);assert.deepEqual(restored.completed,s.completed);
});
test('levels get harder and have no level 100 cutoff',()=>{
  assert.equal(xpForLevel(2),66);assert.equal(levelInfo(65).level,1);assert.equal(levelInfo(66).level,2);assert.ok(xpForLevel(25)>12000&&xpForLevel(25)<18000);assert.ok(xpForLevel(75)>=95000&&xpForLevel(75)<=105000);
  let previous=0;for(let l=1;l<=300;l++){const required=xpForLevel(l+1)-xpForLevel(l);assert.ok(required>previous);previous=required;assert.equal(levelInfo(xpForLevel(l)).level,l);assert.equal(levelInfo(xpForLevel(l+1)-1).level,l);}
  assert.equal(levelInfo(xpForLevel(600)).level,600);
});
test('unready and repeated rewards cannot mint XP',()=>{
  const s=start();assert.throws(()=>claimQuest(s,day,'checkin'));earn(s,day,'checkin');assert.equal(totalXp(s.hunter),20);
  assert.throws(()=>claimQuest(s,day,'checkin'));recordFact(s.hunter,day,'checkin');assert.equal(totalXp(s.hunter),20);
  assert.throws(()=>claimQuest(s,day,'__proto__'));assert.throws(()=>claimQuest(s,day,'unknown'));
});
test('rest and workout share one daily reward; extra sets and water earn nothing',()=>{
  const s=start();s.programs=[{id:'p',name:'Program',days:[],time:'18:00',exercises:[{id:'squat',sets:2,reps:'10',rest:60}]}];
  s.completed[`${day}:p:squat:0`]=true;assert.equal(questsFor(s,day).find(q=>q.id==='main').ready,false);
  s.completed[`${day}:p:squat:1`]=true;assert.equal(completion(s,day,s.programs[0]).percent,100);claimQuest(s,day,'main');assert.equal(totalXp(s.hunter),120);
  s.completed[`${day}:p:squat:1`]=false;s.completed[`${day}:p:squat:1`]=true;s.water[day]=5000;recordFact(s.hunter,day,'rest');assert.throws(()=>claimQuest(s,day,'main'));assert.equal(totalXp(s.hunter),120);
  const rest=start();earn(rest,day,'rest');assert.equal(totalXp(rest.hunter),120);assert.equal(rest.programs.length,0);
});
test('daily rollover and missed days retain rewards and create new quests',()=>{
  const s=start();earn(s,day,'checkin');earn(s,day,'guide');ensureDay(s.hunter,'2026-12-04');assert.equal(totalXp(s.hunter),50);assert.ok(questsFor(s,'2026-12-04').every(q=>!q.claimed));earn(s,'2026-12-04','checkin');assert.equal(totalXp(s.hunter),70);
});
test('clock rollback blocks new rewards without erasing the saved ledger',()=>{
  const s=start();earn(s,day,'checkin');ensureDay(s.hunter,'2026-12-02');assert.equal(ensureDay(s.hunter,day),false);assert.throws(()=>earn(s,day,'guide'));assert.equal(totalXp(s.hunter),20);assert.ok(questsFor(s,day).every(q=>q.blocked));
});
test('side quests unlock after a daily claim, rotate deterministically and have quiet days',()=>{
  const s=start();const q=sideQuest(s.hunter,day);assert.ok(q);assert.equal(q.unlocked,false);assert.deepEqual(sideQuest(s.hunter,day),q);assert.throws(()=>recordFact(s.hunter,day,'side'));
  earn(s,day,'checkin');assert.equal(sideQuest(s.hunter,day).unlocked,true);earn(s,day,'side');assert.equal(totalXp(s.hunter),65);assert.throws(()=>claimQuest(s,day,'side'));assert.equal(sideQuest(s.hunter,'2026-12-02'),null);assert.ok(sideQuest(s.hunter,'2026-12-03'));
});
test('reflection tasks require a real-length entry',()=>{
  const s=start();let found=false;for(let i=1;i<20;i++){const d=`2026-12-${String(i).padStart(2,'0')}`;ensureDay(s.hunter,d);const q=sideQuest(s.hunter,d);if(q?.id==='reflection'){earn(s,d,'checkin');assert.throws(()=>recordFact(s.hunter,d,'side','ok'));recordFact(s.hunter,d,'side','Formuma odaklandım.');assert.equal(s.hunter.days[d].note,'Formuma odaklandım.');found=true;break;}}assert.ok(found);
});
test('boss needs distinct main quest days, rewards once and resets Monday',()=>{
  const s=start('2026-11-30');for(const d of ['2026-11-30','2026-12-01','2026-12-02','2026-12-03'])earn(s,d,'rest');assert.equal(bossInfo(s.hunter,'2026-12-03').count,4);assert.equal(Object.keys(s.hunter.bosses).length,0);
  const result=earn(s,'2026-12-04','rest');assert.equal(result.earned,300);assert.equal(result.bossDefeated,true);earn(s,'2026-12-04','checkin');assert.equal(Object.keys(s.hunter.bosses).length,1);assert.equal(totalXp(s.hunter),800);
  ensureDay(s.hunter,'2026-12-07');assert.equal(bossInfo(s.hunter,'2026-12-07').count,0);assert.equal(bossInfo(s.hunter,'2026-12-07').floor,2);assert.equal(bossInfo(s.hunter,'2026-12-07').target,5);assert.equal(totalXp(s.hunter),800);
});
test('first Sunday gets a reachable boss and calendar weeks cross year and DST boundaries',()=>{
  const s=start('2026-12-06');assert.equal(bossInfo(s.hunter,'2026-12-06').target,1);assert.equal(earn(s,'2026-12-06','rest').earned,300);assert.deepEqual(validateHunter(s.hunter),s.hunter);
  assert.equal(weekKey('2027-01-01'),'2026-12-28');assert.equal(weekKey('2026-03-29'),'2026-03-23');assert.equal(weekKey('2026-03-30'),'2026-03-30');
});
test('level up grants only three allocatable points per earned level',()=>{
  const s=start();assert.throws(()=>spendPoint(s.hunter,'power'));
  earn(s,'2026-12-01','rest');assert.equal(levelInfo(totalXp(s.hunter)).level,2);
  spendPoint(s.hunter,'power');spendPoint(s.hunter,'focus');spendPoint(s.hunter,'resolve');assert.throws(()=>spendPoint(s.hunter,'power'));assert.throws(()=>spendPoint(s.hunter,'toString'));assert.deepEqual(validateHunter(s.hunter),s.hunter);
});
test('character backup roundtrip preserves quests, rewards, appearance and notes without aliases',()=>{
  const s=start();earn(s,day,'checkin');earn(s,day,'side');s.hunter.style='oracle';
  const restored=validateState(JSON.parse(JSON.stringify(s)));assert.deepEqual(restored,s);restored.hunter.days[day].claims.push('guide');assert.notDeepEqual(restored.hunter.days,s.hunter.days);
});
test('corrupt character imports reject duplicate XP, fake bosses, invalid dates and overspending',()=>{
  const s=start();earn(s,day,'checkin');
  const corrupt=[h=>h.days[day].claims.push('checkin'),h=>h.days[day].claims.push('constructor'),h=>h.bosses['2026-11-30']=true,h=>h.points.power=100,h=>h.version=99,h=>h.style='unknown',h=>h.title='awakened',h=>h.days['2026-02-30']={facts:[],claims:[],note:''},h=>h.days[day].note='x'.repeat(401),h=>h.points=[]];
  for(const mutation of corrupt){const bad=structuredClone(s.hunter);mutation(bad);assert.throws(()=>validateHunter(bad));}
});
