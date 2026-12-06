import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,validateState,agendaFor,completion,reminderList,dateKey,readState,STORAGE_KEY} from '../src/store.js';
const program={id:'p1',name:'Tam vücut',days:[1,3,5],time:'18:00',notify:true,exercises:[{id:'squat',sets:3,reps:'10',rest:60}]};
test('local date keys do not depend on UTC conversion',()=>assert.equal(dateKey(new Date(2026,10,29,0,1)),'2026-11-29'));
test('calendar merges recurring sessions and one-time events in time order',()=>{const s=emptyState();s.programs=[program];s.events=[{id:'e1',title:'Yürüyüş',time:'08:00',date:'2026-11-30'}];assert.deepEqual(agendaFor(s,'2026-11-30').map(e=>e.title),['Yürüyüş','Tam vücut']);assert.equal(agendaFor(s,'2026-12-01').length,0);});
test('completion persists set-by-set and dates are independent',()=>{const s=emptyState();s.completed['2026-11-30:p1:squat:0']=true;assert.deepEqual(completion(s,'2026-11-30',program),{done:1,total:3,percent:33});assert.equal(completion(s,'2026-12-01',program).done,0);});
test('backup rejects unknown exercises and impossible dates',()=>{const s=emptyState();s.programs=[program];assert.throws(()=>validateState(s,new Set(['bench'])));s.programs=[];s.events=[{id:'x',title:'x',time:'09:00',date:'2026-02-31'}];assert.throws(()=>validateState(s));});
test('turning program reminders off does not remove calendar sessions',()=>{const s=emptyState();s.programs=[{...program,notify:false}];assert.equal(reminderList(s).length,0);assert.equal(agendaFor(s,'2026-11-30').length,1);});
test('valid backup round-trips without aliasing source',()=>{const s=emptyState();s.programs=[program];const result=validateState(s,new Set(['squat']));result.programs[0].name='Changed';assert.equal(s.programs[0].name,'Tam vücut');});

const validEvent=()=>({id:'e1',title:'Yürüyüş',date:'2026-12-01',time:'08:00',notify:true});
const validReminder=()=>({id:'r1',title:'Su iç',type:'water',enabled:true,mode:'hourly',time:'08:00',days:[],date:'',startHour:8,endHour:22});

test('blank initial profile and supported numeric profile values are valid',()=>{
  assert.deepEqual(validateState(emptyState()),emptyState());
  for(const profile of [{age:'18',height:'100',weight:'30.5'},{age:100,height:250,weight:350}]) {
    const s=emptyState();Object.assign(s.profile,profile);assert.doesNotThrow(()=>validateState(s));
  }
});

test('profile rejects out-of-range, coercible nonnumeric and unsupported choices',()=>{
  for(const patch of [{age:'17'},{age:101},{age:18.5},{age:true},{height:99},{height:'251'},
    {weight:'29.9'},{weight:351},{weight:[]},{weight:null},{weight:'Infinity'},
    {waterGoal:[2000]},{waterGoal:'2000\" autofocus'},{experience:'Expert'},{goal:'Unknown'}]) {
    const s=emptyState();Object.assign(s.profile,patch);assert.throws(()=>validateState(s),/Profil/);
  }
});

test('record IDs reject HTML injection and unsafe property names in each collection',()=>{
  for(const bad of ['','x\" onmouseover=\"alert(1)','<img src=x onerror=alert(1)>','a:b','__proto__','constructor','a'.repeat(161)]) {
    const states=[emptyState(),emptyState(),emptyState(),emptyState()];
    states[0].programs=[{...structuredClone(program),id:bad}];
    states[1].programs=[{...structuredClone(program),exercises:[{...program.exercises[0],id:bad}]}];
    states[2].events=[{...validEvent(),id:bad}];
    states[3].reminders=[{...validReminder(),id:bad}];
    for(const s of states)assert.throws(()=>validateState(s));
  }
});

test('duplicate events and duplicate exercises cannot merge separate records',()=>{
  const s=emptyState();s.events=[validEvent(),validEvent()];assert.throws(()=>validateState(s),/Takvim/);
  s.events=[];s.programs=[{...program,exercises:[program.exercises[0],program.exercises[0]]}];
  assert.throws(()=>validateState(s),/Hareket/);
});

test('notification flags reject truthy strings and malformed day selections',()=>{
  const s=emptyState();s.programs=[{...program,notify:'false'}];assert.throws(()=>validateState(s),/Program/);
  s.programs=[];s.events=[{...validEvent(),notify:1}];assert.throws(()=>validateState(s),/Takvim/);
  s.events=[];s.reminders=[{...validReminder(),enabled:'false'}];assert.throws(()=>validateState(s),/Hatırlatıcı/);
  s.reminders=[{...validReminder(),mode:'weekly',days:[]}];assert.throws(()=>validateState(s),/Haftalık/);
  s.reminders=[{...validReminder(),mode:'weekly',days:[1,1]}];assert.throws(()=>validateState(s),/Hatırlatıcı/);
});

test('history validates composite keys while preserving deleted-program history',()=>{
  const s=emptyState();s.completed['2026-12-01:deleted-program:squat:9']=true;
  assert.equal(validateState(s).completed['2026-12-01:deleted-program:squat:9'],true);
  for(const key of ['__proto__','constructor','2026-02-31:p1:squat:0','2026-12-01:p1:squat:10','2026-12-01:p1:squat:-1','2026-12-01:p1\":squat:0']) {
    const bad=emptyState();bad.completed=JSON.parse(`{${JSON.stringify(key)}:true}`);
    assert.throws(()=>validateState(bad),/Antrenman/);
  }
  const bad=emptyState();bad.water=JSON.parse('{"__proto__":2000}');assert.throws(()=>validateState(bad),/Su kaydı/);
});

test('unknown imported fields are not retained and object collections reject arrays',()=>{
  const s=JSON.parse(JSON.stringify(emptyState()));
  Object.defineProperty(s,'__proto__',{value:{polluted:true},enumerable:true});s.loadError='injected';s.profile.unexpected='ignored';
  const clean=validateState(s);
  assert.equal(Object.hasOwn(clean,'__proto__'),false);assert.equal(Object.hasOwn(clean,'loadError'),false);
  assert.equal(Object.hasOwn(clean.profile,'unexpected'),false);assert.equal({}.polluted,undefined);
  for(const field of ['profile','water','completed']) {const bad=emptyState();bad[field]=[];assert.throws(()=>validateState(bad));}
});

test('failed local restore preserves the original storage without overwriting it',()=>{
  const previous=globalThis.localStorage;const raw='{corrupt-json';let writes=0;
  globalThis.localStorage={getItem:key=>{assert.equal(key,STORAGE_KEY);return raw;},setItem:()=>writes++};
  try {const result=readState();assert.match(result.loadError,/korunuyor/);assert.equal(writes,0);assert.equal(globalThis.localStorage.getItem(STORAGE_KEY),raw);}
  finally {if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous;}
});

test('new programs do not create calendar sessions before their start date',()=>{
  const s=emptyState();s.programs=[{...program,startDate:'2026-12-02'}];
  assert.equal(agendaFor(s,'2026-11-30').length,0);
  assert.equal(agendaFor(s,'2026-12-02').length,1);
  assert.equal(agendaFor(s,'2026-12-04').length,1);
  const restored=validateState(s);
  assert.equal(restored.programs[0].startDate,'2026-12-02');
  assert.equal(agendaFor(restored,'2026-11-30').length,0);
});

test('legacy programs without startDate keep their previous calendar behavior',()=>{
  const s=emptyState();s.programs=[program];
  const restored=validateState(s);
  assert.equal(Object.hasOwn(restored.programs[0],'startDate'),false);
  assert.equal(agendaFor(restored,'2026-11-30').length,1);
});

test('invalid program start dates are rejected without blocking explicit past events',()=>{
  for(const startDate of ['','2026-02-30','not-a-date',null,20261202]) {
    const s=emptyState();s.programs=[{...program,startDate}];assert.throws(()=>validateState(s),/Program/);
  }
  const s=emptyState();s.programs=[{...program,startDate:'2026-12-02'}];
  s.events=[{...validEvent(),date:'2026-11-30',programId:program.id}];
  assert.deepEqual(agendaFor(validateState(s),'2026-11-30').map(e=>e.id),['e1']);
});
