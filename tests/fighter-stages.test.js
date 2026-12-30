import test from 'node:test';
import assert from 'node:assert/strict';
import {FIGHTERS,FIGHTER_STAGES,stageForLevel,fighterImage} from '../src/fighter-stages.js';
import {emptyHunter,totalXp,levelInfo,xpForLevel,validateHunter} from '../src/hunter.js';
import {emptyState,validateState} from '../src/store.js';
import {heroView,stageSheet} from '../src/views/hero.js';
import {homeView} from '../src/views/home.js';

// Build historical reward ledgers, without introducing a mutable XP counter.
function historyAt(level){
  const h=emptyHunter(),count=Math.max(7,Math.ceil(xpForLevel(level)/170));
  for(let n=0;n<count;n++){
    const date=new Date(Date.UTC(2000,0,1)+n*86400000).toISOString().slice(0,10);
    h.days[date]={facts:['checkin','guide','rest'],claims:['checkin','guide','main'],note:n?'':'İlk antrenman günüm.'};
    h.startedAt||=date;h.latestDay=date;
  }
  return h;
}
test('appearances switch at exactly 25, 50 and 75 and remain Pro above 100',()=>{
  for(const [level,expected] of [[1,'noob'],[24,'noob'],[25,'beginner'],[49,'beginner'],[50,'expert'],[74,'expert'],[75,'pro'],[100,'pro'],[101,'pro'],[600,'pro']]){
    assert.equal(stageForLevel(levelInfo(xpForLevel(level)).level).id,expected);
    for(const fighter of FIGHTERS)assert.equal(fighterImage(fighter.id,level),`art/fighters/${fighter.id}-${expected}.webp`);
  }
  assert.equal(new Set(FIGHTERS.flatMap(f=>FIGHTER_STAGES.map(s=>fighterImage(f.id,s.level)))).size,12);
});
test('legacy armor migrates with original unlock rules while preserving earned progress and fitness data',()=>{
  for(const [level,armor,expected] of [[5,1,'noob'],[15,2,'noob'],[30,3,'beginner']]){
    const state=emptyState(),old={...historyAt(level),version:1,armor,style:'oracle',title:'steady',points:{power:3,focus:2,resolve:1}};
    state.hunter=old;state.water['2026-12-01']=1250;state.completed['2026-12-01:p:squat:0']=true;
    const restored=validateState(state),h=restored.hunter;
    assert.equal(h.version,2);assert.equal('armor' in h,false);assert.equal(h.style,old.style);assert.equal(h.title,old.title);
    assert.equal(totalXp(h),totalXp(old));assert.deepEqual(h.days,old.days);assert.deepEqual(h.points,old.points);assert.deepEqual(h.bosses,old.bosses);
    assert.deepEqual(restored.water,state.water);assert.deepEqual(restored.completed,state.completed);
    assert.equal(stageForLevel(levelInfo(totalXp(h)).level).id,expected);assert.deepEqual(validateState(restored),restored);
  }
});
test('legacy invalid armor still rejects and stale armor cannot override the new level appearance',()=>{
  assert.throws(()=>validateHunter({...emptyHunter(),version:1,armor:3}));
  const h=validateHunter({...emptyHunter(),armor:3});assert.equal('armor' in h,false);
  assert.equal(stageForLevel(levelInfo(totalXp(h)).level).id,'noob');
  assert.deepEqual(validateHunter(emptyHunter()),emptyHunter());
});
test('home and character use earned level, preview all stages, and leave the ledger unchanged',()=>{
  for(const level of [1,25,50,75]){
    const state=emptyState();state.hunter=historyAt(level);state.hunter.style='vanguard';const original=structuredClone(state),today=state.hunter.latestDay;
    const stage=stageForLevel(level),character=heroView(state,today),home=homeView(state,today);
    assert.match(character,new RegExp(`data-fighter-stage="${stage.id}"`));assert.ok(home.includes(fighterImage('vanguard',level)));
    for(const s of FIGHTER_STAGES)assert.ok(character.includes(`data-stage-preview="${s.id}"`));
    assert.deepEqual(state,original);
  }
});
test('locked appearances can be previewed without changing the active character',()=>{
  const h=emptyHunter(),before=structuredClone(h),pro=stageSheet(h,'pro');
  assert.match(pro.view(),/Seviye 75’e ulaştığında/);assert.match(pro.view(),/sentinel-pro\.webp/);
  assert.match(stageSheet(h,'noob').view(),/Şu anki görünümün/);assert.equal(stageSheet(h,'x'),null);
  assert.deepEqual(h,before);
});
