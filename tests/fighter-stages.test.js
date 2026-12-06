import test from 'node:test';
import assert from 'node:assert/strict';
import {FIGHTERS,FIGHTER_STAGES,stageForLevel,fighterImage} from '../src/fighter-stages.js';
import {emptyHunter,totalXp,levelInfo,xpForLevel,validateHunter} from '../src/hunter.js';
import {emptyState,validateState} from '../src/store.js';
import {renderCharacter,renderHunterHome} from '../src/hunter-ui.js';
import {bindHunter} from '../src/hunter-actions.js';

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
    for(const fighter of FIGHTERS)assert.equal(fighterImage(fighter.id,level),`art/fighters/${fighter.id}-${expected}.png`);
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
    const state=emptyState();state.hunter=historyAt(level);state.hunter.style='vanguard';const original=structuredClone(state);
    const stage=stageForLevel(level),character=renderCharacter(state),home=renderHunterHome(state);
    assert.match(character,new RegExp(`data-fighter-stage="${stage.id}"`));assert.match(home,new RegExp(`data-fighter-stage="${stage.id}"`));
    for(const s of FIGHTER_STAGES)assert.ok(character.includes(`data-stage-preview="${s.id}"`));
    assert.ok(!character.includes('data-armor'));assert.deepEqual(state,original);
  }
});
test('preview buttons open locked appearances without saving or changing the active character',()=>{
  const state=emptyState(),before=structuredClone(state),buttons=FIGHTER_STAGES.map(s=>({dataset:{stagePreview:s.id}})),opened=[];
  const previous=globalThis.document;
  globalThis.document={querySelector:()=>null,querySelectorAll:s=>s==='[data-stage-preview]'?buttons:[]};
  try {
    bindHunter({getState:()=>state,openModal:(title,body)=>opened.push({title,body}),save:()=>assert.fail('Preview must never save')});
    for(const button of buttons)button.onclick();
    assert.equal(opened.length,4);assert.match(opened[3].body,/Seviye 75’e ulaştığında/);assert.match(opened[3].body,/sentinel-pro.png/);
    assert.deepEqual(state,before);
  } finally {if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
