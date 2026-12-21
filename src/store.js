import {emptyHunter,validateHunter} from './hunter.js';
export const STORAGE_KEY = 'tempo.v1';
export const dateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
import {emptyNutrition,validateNutrition} from './nutrition.js';
export const emptyState = () => ({version:1,profile:{name:'',height:'',age:'',weight:'',intensity:'Orta',experience:'Başlangıç',goal:'Düzen kazanmak',waterGoal:2000,equipment:'gym',daysPerWeek:3,sessionMinutes:45},programs:[],events:[],reminders:[],water:{},completed:{},logs:{},hunter:emptyHunter(),nutrition:emptyNutrition()});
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
       !(p.week===undefined||Number.isInteger(p.week)&&p.week>=0&&p.week<8)||!(p.label===undefined||text(p.label,80))||!(p.plan===undefined||text(p.plan,20))) throw new Error('Program bilgileri geçersiz.');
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
  // Rebuild the versioned shape instead of preserving unknown imported fields
  // such as loadError, __proto__, or future executable-looking UI attributes.
  return {
    version:1,
    profile:{name:profile.name,height:profile.height??'',age:profile.age??'',weight:profile.weight??'',
      intensity:profile.intensity,experience:profile.experience,goal:profile.goal,waterGoal:Number(profile.waterGoal),
      equipment:profile.equipment??'gym',daysPerWeek:Number(profile.daysPerWeek??3),sessionMinutes:Number(profile.sessionMinutes??45)},
    programs:value.programs.map(p=>({id:p.id,name:p.name,days:[...p.days],time:p.time,notify:p.notify??true,
      ...(p.startDate===undefined?{}:{startDate:p.startDate}),
      ...(p.weeks===undefined?{}:{weeks:p.weeks.map(w=>w.map(e=>({id:e.id,sets:e.sets,reps:e.reps,rest:e.rest})))}),
      ...(p.week===undefined?{}:{week:p.week}),...(p.label===undefined?{}:{label:p.label}),...(p.plan===undefined?{}:{plan:p.plan}),
      exercises:p.exercises.map(e=>({id:e.id,sets:e.sets,reps:e.reps,rest:e.rest}))})),
    events:value.events.map(e=>({id:e.id,title:e.title,date:e.date,time:e.time,programId:e.programId??'',notify:e.notify??true})),
    reminders:value.reminders.map(r=>({id:r.id,title:r.title,type:r.type,enabled:r.enabled,mode:r.mode,time:r.time,
      days:[...r.days],date:r.mode==='once'?r.date:'',
      startHour:r.mode==='hourly'?r.startHour:8,endHour:r.mode==='hourly'?r.endHour:22})),
    water:Object.fromEntries(Object.entries(value.water)),
    completed:Object.fromEntries(Object.entries(value.completed)),
    logs:Object.fromEntries(Object.entries(logs).map(([k,v])=>[k,{kg:v.kg,reps:v.reps}])),
    hunter:validateHunter(value.hunter),
    nutrition:validateNutrition(value.nutrition),
  };
}
export function readState(){try{const raw=localStorage.getItem(STORAGE_KEY);return raw?validateState(JSON.parse(raw)):emptyState();}catch(error){return {...emptyState(),loadError:'Kayıt okunamadı. Mevcut cihaz kaydı korunuyor; yedek dosyanı içe aktararak geri yükleyebilirsin.'};}}
export function writeState(state){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
export function agendaFor(state,date){
  const weekday=new Date(`${date}T12:00:00`).getDay();
  const recurring=state.programs.filter(p=>p.days.includes(weekday)&&(!p.startDate||date>=p.startDate)).map(p=>({id:`program-${p.id}`,title:p.name,time:p.time,date,programId:p.id,recurring:true}));
  return [...recurring,...state.events.filter(e=>e.date===date)].sort((a,b)=>a.time.localeCompare(b.time));
}
export function reminderList(state){
  const base={enabled:true,type:'workout',startHour:8,endHour:22,date:'',days:[]};
  return [...state.reminders,...state.programs.filter(p=>p.days.length&&p.notify!==false).map(p=>({...base,id:`program-${p.id}`,title:p.name,mode:'weekly',days:p.days,time:p.time})),...state.events.filter(e=>e.notify!==false).map(e=>({...base,id:`event-${e.id}`,title:e.title,mode:'once',date:e.date,time:e.time}))];
}
export function completion(state,date,program){
  const total=program.exercises.reduce((n,e)=>n+e.sets,0);
  const done=program.exercises.reduce((n,e)=>n+Array.from({length:e.sets},(_,i)=>state.completed[`${date}:${program.id}:${e.id}:${i}`]?1:0).reduce((a,b)=>a+b,0),0);
  return {done,total,percent:total?Math.round(done/total*100):0};
}
