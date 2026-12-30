import {emptyHunter,validateHunter} from './hunter.js';
import {dateKey} from './dates.js';
import {agendaFor,completion} from './training.js';
import {upgradePlan} from './comeback.js';
export {dateKey,agendaFor,completion};
export const STORAGE_KEY = 'tempo.v1';
export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
import {emptyNutrition,validateNutrition} from './nutrition.js';
export const emptyState = () => ({version:1,profile:{name:'',height:'',age:'',weight:'',intensity:'Orta',experience:'Başlangıç',goal:'Düzen kazanmak',waterGoal:2000,equipment:'gym',daysPerWeek:3,sessionMinutes:45},programs:[],events:[],reminders:[],water:{},completed:{},logs:{},sessions:{},weights:{},hunter:emptyHunter(),nutrition:emptyNutrition()});
export function validateState(value, exerciseIds) {
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
    (Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
  const text=(v,max=160,allowBlank=false)=>typeof v==='string'&&v.length<=max&&(allowBlank||v.trim().length>0);
  const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(v)&&!['__proto__','prototype','constructor'].includes(v);
  const time=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  const days=v=>Array.isArray(v)&&v.length<=7&&new Set(v).size===v.length&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=6);
  const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number(v.slice(0,4))>=2000&&dateKey(new Date(`${v}T12:00:00`))===v;
  const optionalBoolean=v=>v===undefined||typeof v==='boolean';
  const number=(v,min,max,integer=false)=>
    (typeof v==='number'||typeof v==='string'&&/^\d+(\.\d+)?$/.test(v))&&
    Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max&&(!integer||Number.isInteger(Number(v)));
  const optionalNumber=(v,min,max,integer=false)=>v===undefined||v===''||number(v,min,max,integer);

  if (!record(value)||value.version!==1||!record(value.profile)||!Array.isArray(value.programs)||
      !Array.isArray(value.events)||!Array.isArray(value.reminders)||!record(value.water)||!record(value.completed)) {
    throw new Error('Bu dosya geçerli bir Tempo yedeği değil.');
  }
  if(value.programs.length>200||value.events.length>2000||value.reminders.length>100) throw new Error('Yedekte çok fazla kayıt var.');
  const profile=value.profile;
  if (!text(profile.name,60,true)||!['Hafif','Orta','Yoğun'].includes(profile.intensity)||
      !['Başlangıç','Orta','İleri'].includes(profile.experience)||
      !['Düzen kazanmak','Güçlenmek','Kas geliştirmek','Kondisyon artırmak','Kilo kontrolü'].includes(profile.goal)||
      !(profile.equipment===undefined||['gym','home','bodyweight'].includes(profile.equipment))||
      !(profile.daysPerWeek===undefined||number(profile.daysPerWeek,2,5,true))||
      !(profile.sessionMinutes===undefined||[30,45,60].includes(Number(profile.sessionMinutes)))||
      !(profile.trainingDays===undefined||days(profile.trainingDays)&&profile.trainingDays.length>=2&&profile.trainingDays.length<=5)||
      !optionalNumber(profile.age,18,100,true)||!optionalNumber(profile.height,100,250)||
      !optionalNumber(profile.weight,30,350)||!number(profile.waterGoal,250,10000)) {
    throw new Error('Profil bilgileri geçersiz.');
  }
  const ids=new Set();
  for(const p of value.programs){
    if(!record(p)||!id(p.id)||ids.has(p.id)||!text(p.name,80)||!time(p.time)||!days(p.days)||
       !optionalBoolean(p.notify)||!(p.startDate===undefined||date(p.startDate))||
       !Array.isArray(p.exercises)||p.exercises.length<1||p.exercises.length>100) {
      throw new Error('Program bilgileri geçersiz.');
    }
    if(!(p.weeks===undefined||Array.isArray(p.weeks)&&p.weeks.length<=8&&p.weeks.every(w=>Array.isArray(w)&&w.length>=1&&w.length<=100&&w.every(e=>record(e)&&id(e.id)&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=10&&text(e.reps,20)&&Number.isInteger(e.rest)&&e.rest>=0&&e.rest<=600)))||
       !(p.week===undefined||Number.isInteger(p.week)&&p.week>=0&&p.week<8)||!(p.label===undefined||text(p.label,80))||!(p.plan===undefined||text(p.plan,20))||
       ![p.hold,p.cycle,p.rev].every(n=>n===undefined||Number.isInteger(n)&&n>=0&&n<=500)) throw new Error('Program bilgileri geçersiz.');
    ids.add(p.id);
    const movementIds=new Set();
    for(const e of p.exercises){
      if(!record(e)||!id(e.id)||movementIds.has(e.id)||(exerciseIds&&!exerciseIds.has(e.id))||
         !Number.isInteger(e.sets)||e.sets<1||e.sets>10||!text(e.reps,20)||
         !Number.isInteger(e.rest)||e.rest<0||e.rest>600) throw new Error('Hareket bilgileri geçersiz.');
      movementIds.add(e.id);
    }
  }
  const eventIds=new Set();
  for(const e of value.events){
    if(!record(e)||!id(e.id)||eventIds.has(e.id)||!text(e.title,80)||!date(e.date)||!time(e.time)||
       !optionalBoolean(e.notify)||!(e.programId===undefined||e.programId===''||id(e.programId)&&ids.has(e.programId))) {
      throw new Error('Takvim kaydı geçersiz.');
    }
    eventIds.add(e.id);
  }
  const reminderIds=new Set();
  for(const r of value.reminders){
    if(!record(r)||!id(r.id)||reminderIds.has(r.id)||!text(r.title,100)||typeof r.enabled!=='boolean'||
       !['water','workout','custom'].includes(r.type)||!['hourly','daily','weekly','once'].includes(r.mode)||
       !time(r.time)||!days(r.days)) throw new Error('Hatırlatıcı bilgileri geçersiz.');
    reminderIds.add(r.id);
    if(r.mode==='hourly'&&(!Number.isInteger(r.startHour)||!Number.isInteger(r.endHour)||r.startHour<0||r.endHour>23||r.startHour>r.endHour)) throw new Error('Saat aralığı geçersiz.');
    if(r.mode==='once'&&!date(r.date)) throw new Error('Hatırlatıcı tarihi geçersiz.');
    if(r.mode==='weekly'&&!r.days.length) throw new Error('Haftalık hatırlatıcı için en az bir gün gerekli.');
  }
  for(const [k,v] of Object.entries(value.water)) {
    if(!date(k)||!Number.isFinite(v)||v<0||v>100000) throw new Error('Su kaydı geçersiz.');
  }
  for(const [k,v] of Object.entries(value.completed)) {
    const parts=k.split(':');
    // Keep history for deleted programs, but never accept object-property names
    // or injected markup as record keys. Set indexes are zero-based (max 10 sets).
    if(parts.length!==4||!date(parts[0])||!id(parts[1])||!id(parts[2])||!/^[0-9]$/.test(parts[3])||typeof v!=='boolean') {
      throw new Error('Antrenman kaydı geçersiz.');
    }
  }
  const logs=value.logs??{};
  if(!record(logs))throw new Error('Kilo kayıtları geçersiz.');
  for(const [k,v] of Object.entries(logs)){
    const parts=k.split(':');
    if(parts.length!==4||!date(parts[0])||!id(parts[1])||!id(parts[2])||!/^[0-9]$/.test(parts[3])||!record(v)||
       !Number.isFinite(v.kg)||v.kg<0||v.kg>1000||!Number.isFinite(v.reps)||v.reps<0||v.reps>10000) throw new Error('Kilo kaydı geçersiz.');
  }
  const sessions=value.sessions??{},weights=value.weights??{};
  if(!record(sessions)||Object.keys(sessions).length>30000||!record(weights)||Object.keys(weights).length>10000)throw new Error('Antrenman geçmişi geçersiz.');
  for(const [k,v] of Object.entries(sessions)){
    const [day,program,...rest]=k.split(':');
    if(rest.length||!date(day)||!id(program)||!record(v)||![v.start,v.end].every(n=>Number.isInteger(n)&&n>=0&&n<=8.64e15)||
       ![v.done,v.total].every(n=>Number.isInteger(n)&&n>=0&&n<=1000)||v.done>v.total)throw new Error('Antrenman geçmişi geçersiz.');
  }
  for(const [k,v] of Object.entries(weights))if(!date(k)||typeof v!=='number'||!(v>=30&&v<=350))throw new Error('Kilo ölçümü geçersiz.');
  // Rebuild the versioned shape instead of preserving unknown imported fields
  // such as loadError, __proto__, or future executable-looking UI attributes.
  return {
    version:1,
    profile:{name:profile.name,height:profile.height??'',age:profile.age??'',weight:profile.weight??'',
      intensity:profile.intensity,experience:profile.experience,goal:profile.goal,waterGoal:Number(profile.waterGoal),
      equipment:profile.equipment??'gym',daysPerWeek:Number(profile.daysPerWeek??3),sessionMinutes:Number(profile.sessionMinutes??45),
      ...(profile.trainingDays===undefined?{}:{trainingDays:[...profile.trainingDays]})},
    programs:value.programs.map(p=>({id:p.id,name:p.name,days:[...p.days],time:p.time,notify:p.notify??true,
      ...(p.startDate===undefined?{}:{startDate:p.startDate}),
      ...(p.weeks===undefined?{}:{weeks:p.weeks.map(w=>w.map(e=>({id:e.id,sets:e.sets,reps:e.reps,rest:e.rest})))}),
      ...(p.week===undefined?{}:{week:p.week}),...(p.label===undefined?{}:{label:p.label}),...(p.plan===undefined?{}:{plan:p.plan}),
      ...Object.fromEntries(['hold','cycle','rev'].filter(k=>p[k]!==undefined).map(k=>[k,p[k]])),
      exercises:p.exercises.map(e=>({id:e.id,sets:e.sets,reps:e.reps,rest:e.rest}))})),
    events:value.events.map(e=>({id:e.id,title:e.title,date:e.date,time:e.time,programId:e.programId??'',notify:e.notify??true})),
    reminders:value.reminders.map(r=>({id:r.id,title:r.title,type:r.type,enabled:r.enabled,mode:r.mode,time:r.time,
      days:[...r.days],date:r.mode==='once'?r.date:'',
      startHour:r.mode==='hourly'?r.startHour:8,endHour:r.mode==='hourly'?r.endHour:22})),
    water:Object.fromEntries(Object.entries(value.water)),
    completed:Object.fromEntries(Object.entries(value.completed)),
    logs:Object.fromEntries(Object.entries(logs).map(([k,v])=>[k,{kg:v.kg,reps:v.reps}])),
    sessions:Object.fromEntries(Object.entries(sessions).map(([k,v])=>[k,{start:v.start,end:v.end,done:v.done,total:v.total}])),
    weights:Object.fromEntries(Object.entries(weights)),
    hunter:validateHunter(value.hunter),
    nutrition:validateNutrition(value.nutrition),
  };
}
export function readState(){try{const raw=localStorage.getItem(STORAGE_KEY);return raw?validateState(JSON.parse(raw)):emptyState();}catch(error){return {...emptyState(),loadError:'Telefondaki kayıt bozuk görünüyor, silinmeden korunuyor. Yedek dosyan varsa onu yükle.'};}}
export function writeState(state){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
const inRange=(v,min,max)=>String(v??'').trim()!==''&&Number(v)>=min&&Number(v)<=max;
/** Age, height and weight live in two places for historic reasons; this keeps them equal. */
export function saveBody(state,values){
  for(const [k,min,max] of [['age',18,100],['height',100,250],['weight',30,350]]){
    if(!(k in values)||!inRange(values[k],min,max))continue;
    state.profile[k]=String(values[k]);state.nutrition[k]=String(values[k]);
  }
}
export function saveWeight(state,day,kg){
  state.weights[day]=Math.round(kg*10)/10;
  const latest=Object.keys(state.weights).sort().at(-1);
  saveBody(state,{weight:state.weights[latest]});
}
/** Brings a saved state up to date once per start: linked body data, plan recipe, frozen results of past workouts. */
export function upgradeState(state,today){
  let changed=upgradePlan(state,today);
  for(const k of ['age','height','weight']){
    const mine=state.nutrition[k]!==''?state.nutrition[k]:state.profile[k];
    if(mine!==''&&(state.nutrition[k]!==state.profile[k]||typeof state.profile[k]!=='string')){const before=JSON.stringify([state.profile[k],state.nutrition[k]]);saveBody(state,{[k]:mine});changed||=before!==JSON.stringify([state.profile[k],state.nutrition[k]]);}
  }
  if(!Object.keys(state.weights).length&&inRange(state.profile.weight,30,350)){state.weights[today]=Number(state.profile.weight);changed=true;}
  const past=new Set(Object.keys(state.completed).filter(k=>state.completed[k]&&k.slice(0,10)<today).map(k=>k.split(':').slice(0,2).join(':')));
  for(const key of past){
    if(state.sessions[key]?.end)continue;
    const [day,programId]=key.split(':'),program=state.programs.find(p=>p.id===programId);if(!program)continue;
    const {done,total}=completion(state,day,program);if(!done)continue;
    state.sessions[key]={start:state.sessions[key]?.start||0,end:new Date(`${day}T20:00:00`).getTime(),done,total};changed=true;
  }
  return changed;
}
export function reminderList(state){
  const base={enabled:true,type:'workout',startHour:8,endHour:22,date:'',days:[]};
  return [...state.reminders,...state.programs.filter(p=>p.days.length&&p.notify!==false).map(p=>({...base,id:`program-${p.id}`,title:p.name,mode:'weekly',days:p.days,time:p.time})),...state.events.filter(e=>e.notify!==false).map(e=>({...base,id:`event-${e.id}`,title:e.title,mode:'once',date:e.date,time:e.time}))];
}
