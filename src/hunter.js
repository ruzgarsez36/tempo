// All progression is local. Rewards are a once-per-day ledger, not a counter on clicks.
import {stageForLevel} from './fighter-stages.js';
import {addDays,weekDays} from './dates.js';
import {completion,sessionOf,sessionKey,exercisesOn,scheduledPrograms,isPlannedRest} from './training.js';
export const RECORD_XP=25, DAILY_RECORDS=3, GATE_XP=180, REST_XP=60;
export const HUNTER_STYLES=['sentinel','oracle','vanguard'];
export const REWARDS={checkin:20,guide:30,main:120,side:45,drill:30,hydrate:25};
// main.js supplies a program-difficulty rater so workout XP follows the program.
let rater=null;export const setProgramRater=fn=>{rater=fn;};
/** Every stat point adds half a percent XP to its own kind of quest. */
export const STATS=[
  {id:'power',name:'Güç',icon:'dumbbell',effect:'antrenman'},
  {id:'focus',name:'Odak',icon:'scan-eye',effect:'günlük görev'},
  {id:'resolve',name:'İrade',icon:'shield-check',effect:'su ve dinlenme'},
];
export const statBonus=points=>points*.5;
const boosted=(h,stat,xp)=>Math.round(xp*(1+statBonus(h.points[stat])/100));
export const DRILLS=[
  {id:'pushup',unit:'şınav',base:10,icon:'dumbbell'},
  {id:'squat',unit:'squat',base:20,icon:'footprints'},
  {id:'plank',unit:'saniye plank',base:20,icon:'timer'},
  {id:'lunge',unit:'lunge (her bacak)',base:10,icon:'move-down'},
  {id:'crunch',unit:'mekik',base:15,icon:'activity'},
  {id:'burpee',unit:'burpee',base:5,icon:'zap'},
];
export const drillTarget=(drill,level)=>Math.round(drill.base*(1+Math.min(level,90)/30));
export const drillXp=level=>Math.round(30*(1+level/25));
export const hydrateXp=level=>Math.round(25*(1+level/40));
export const SIDE_QUESTS=[
  {id:'kit',name:'Çantanı hazırla',text:'Bir sonraki antrenmanın kıyafetini ve ekipmanını hazırla.',icon:'backpack'},
  {id:'reflection',name:'Günlüğe yaz',text:'Bugün iyi giden bir şeyi yaz.',icon:'notebook-pen'},
  {id:'break',name:'Ekrandan uzaklaş',text:'Kısa bir mola ver, omuzlarını gevşet.',icon:'wind'},
  {id:'rest-plan',name:'Uyku saatini belirle',text:'Bu akşam kaçta yatacağına karar ver.',icon:'moon'},
  {id:'space',name:'Alanını kontrol et',text:'Antrenman yaptığın yerdeki engelleri kaldır, ekipmanın sağlam mı bak.',icon:'shield-check'},
  {id:'reflection',name:'Bir sonraki adım',text:'Sürdürmek istediğin bir alışkanlığı günlüğüne yaz.',icon:'notebook-pen'},
];
const serial=d=>Date.UTC(...[Number(d.slice(0,4)),Number(d.slice(5,7))-1,Number(d.slice(8,10))])/86400000;
const fromSerial=n=>new Date(n*86400000).toISOString().slice(0,10);
export const weekKey=d=>fromSerial(serial(d)-(new Date(serial(d)*86400000).getUTCDay()+6)%7);
// Pace: a steady trainee reaches level 25 in ~2 months, 50 in ~7 and 75 (Pro) in ~14 months.
export const xpForLevel=l=>Math.round(100000*(Math.max(0,l-1)/74)**1.7);
export function levelInfo(xp=0){let lo=1,hi=2;while(xpForLevel(hi)<=xp)hi*=2;while(lo+1<hi){const m=Math.floor((lo+hi)/2);if(xpForLevel(m)<=xp)lo=m;else hi=m;}const start=xpForLevel(lo),needed=xpForLevel(lo+1)-start;return {level:lo,xp,progress:xp-start,needed,percent:Math.min(100,(xp-start)/needed*100),rank:stageForLevel(lo).code};}
export const emptyHunter=()=>({version:2,startedAt:'',latestDay:'',style:'sentinel',title:'rookie',points:{power:0,focus:0,resolve:0},days:{},bosses:{},records:[]});
export const claimXp=(d,k)=>Number.isInteger(d.xp?.[k])?d.xp[k]:REWARDS[k];
export const dayXp=d=>d.claims.reduce((a,k)=>a+claimXp(d,k),0);
export const totalXp=h=>Object.values(h.days).reduce((n,d)=>n+dayXp(d),0)+Object.keys(h.bosses).length*GATE_XP+(h.records?.length||0)*RECORD_XP;
export const freePoints=h=>(levelInfo(totalXp(h)).level-1)*3-Object.values(h.points).reduce((a,b)=>a+b,0);
/** Her rekor bir kez ödüllenir; günde en fazla 3. */
export function awardRecords(h,today,exerciseIds){
  if(!exerciseIds.length||!ensureDay(h,today))return null;
  h.records||=[];let count=0;
  for(const id of exerciseIds){const key=`${today}:${id}`;if(h.records.includes(key)||h.records.filter(r=>r.startsWith(`${today}:`)).length>=DAILY_RECORDS)continue;h.records.push(key);count++;}
  return count?{count,xp:count*RECORD_XP}:null;
}
const mainClaimed=(h,day)=>!!h.days[day]?.claims.includes('main');
export const mainDays=h=>Object.values(h.days).filter(d=>d.claims.includes('main')).length;
export const titlesFor=h=>[
  {id:'rookie',name:'Yeni uyanan',how:'Yolculuğa başla',unlocked:true},
  {id:'steady',name:'Kararlı yolcu',how:'7 gün ana görevini tamamla',unlocked:mainDays(h)>=7},
  {id:'breaker',name:'Kapı kıran',how:'Bir haftalık kapı temizle',unlocked:Object.keys(h.bosses).length>0},
  {id:'awakened',name:'Uyanmış avcı',how:'10. seviyeye ulaş',unlocked:levelInfo(totalXp(h)).level>=10},
];
export function ensureDay(h,today){
  if(!h.startedAt)h.startedAt=today;
  if(today<h.latestDay)return false;
  h.latestDay=today;
  if(!h.days[today])h.days[today]={facts:[],claims:[],note:''};
  return true;
}
const GATES=['Kristal Muhafız','Gölge Nöbetçisi','Boşluk Şövalyesi','Gece Ejderi'];
/** Main-quest days a week needs. The very first week only asks for the days that were left in it. */
const gateTarget=(h,week)=>{const start=h.startedAt||week;return week===weekKey(start)?Math.min(5,7-(serial(start)-serial(week))):5;};
const gateDays=(h,week)=>weekDays(week).filter(day=>mainClaimed(h,day)).length;
export function bossInfo(h,today){
  const week=weekKey(today),start=h.startedAt||today,target=week===weekKey(start)?Math.min(5,7-(serial(start)-serial(week))):5,count=gateDays(h,week);
  const floor=Math.max(1,Math.floor((serial(week)-serial(weekKey(start)))/7)+1);
  return {week,target,count:Math.min(count,target),floor,name:GATES[(floor-1)%GATES.length],defeated:!!h.bosses[week],hp:Math.max(0,target-count),reward:GATE_XP};
}
/** Opens every gate whose week already has enough main-quest days. Returns how many opened. */
function clearGates(h){
  let opened=0;const weeks=new Set();
  for(const [day,d] of Object.entries(h.days))if(d.claims.includes('main'))weeks.add(weekKey(day));
  for(const week of weeks)if(!h.bosses[week]&&gateDays(h,week)>=gateTarget(h,week)){h.bosses[week]=true;opened++;}
  return opened;
}
export function sideQuest(h,today){
  const dayIndex=Math.max(0,serial(today)-serial(h.startedAt||today));
  if(dayIndex%3===1)return null;
  return {...SIDE_QUESTS[(dayIndex+Math.floor(serial(today)/7))%SIDE_QUESTS.length],unlocked:!!h.days[today]?.claims.length};
}
/** XP for one program on one day, scaled by the share of sets that were done. */
export function workoutXp(state,day,program,share=1){
  const xp=rater?rater({...program,exercises:exercisesOn(program,day)}).xp:REWARDS.main;
  return boosted(state.hunter,'power',xp*share);
}
/** Best finished workout of a day in XP, or 0. */
function earnedWorkoutXp(state,day){
  return Math.max(0,...state.programs.map(p=>{const s=sessionOf(state,day,p);return s.finished?workoutXp(state,day,p,s.done/s.total):0;}));
}
const restXp=h=>rater?boosted(h,'resolve',REST_XP):REWARDS.main;
/** The day's single main reward: a finished workout, or rest. Training after choosing rest pays the difference. */
function creditMain(state,day,autoRest=false){
  const h=state.hunter,d=h.days[day];if(!d)return;
  const workout=earnedWorkoutXp(state,day);
  if(d.claims.includes('main')){
    if(d.facts.includes('rest')&&workout>claimXp(d,'main')){d.facts=d.facts.filter(f=>f!=='rest');(d.xp||={}).main=workout;}
    return;
  }
  const rested=d.facts.includes('rest')||autoRest&&isPlannedRest(state,day);
  if(!workout&&!rested)return;
  if(!workout&&!d.facts.includes('rest'))d.facts.push('rest');
  d.claims.push('main');(d.xp||={}).main=workout||restXp(h);
}
function creditWater(state,day){
  const h=state.hunter,d=h.days[day],goal=Number(state.profile?.waterGoal)||2000;
  if(!d||d.claims.includes('hydrate')||(state.water?.[day]||0)<goal)return;
  d.claims.push('hydrate');(d.xp||={}).hydrate=boosted(h,'resolve',hydrateXp(levelInfo(totalXp(h)).level));
}
const measure=(h,fn)=>{const xp=totalXp(h),before=levelInfo(xp).level;const gates=fn()||0,now=totalXp(h);return {earned:now-xp,before,after:levelInfo(now).level,gates};};
/** Gives today's automatic rewards: opening the app, a finished workout or planned rest day, a reached water goal. */
export function settleToday(state,today){
  const h=state.hunter;if(!ensureDay(h,today))return null;
  return measure(h,()=>{
    const d=h.days[today];
    if(!d.facts.includes('checkin'))d.facts.push('checkin');
    if(!d.claims.includes('checkin')){d.claims.push('checkin');(d.xp||={}).checkin=boosted(h,'focus',REWARDS.checkin);}
    creditMain(state,today,true);creditWater(state,today);
    return clearGates(h);
  });
}
/**
 * Closes earlier days: finished workouts, planned rest days and reached water goals nobody claimed in time.
 * Rest days on which the app stayed closed count too, up to the first missed workout.
 */
export function settlePast(state,today){
  const h=state.hunter;
  return measure(h,()=>{
    if(h.latestDay)for(let day=addDays(h.latestDay,1);day<today&&isPlannedRest(state,day);day=addDays(day,1))h.days[day]={facts:[],claims:[],note:''};
    for(const day of Object.keys(h.days))if(day<today){creditMain(state,day,true);creditWater(state,day);}
    return clearGates(h);
  });
}
/** Closes a workout: freezes its result, pays XP and records. `day` may lie in the past when a missed entry is filled in. */
export function finishWorkout(state,day,program,recordIds=[],now=Date.now()){
  const h=state.hunter,c=completion(state,day,program),key=sessionKey(day,program.id);
  return {...c,...measure(h,()=>{
    state.sessions[key]={start:state.sessions[key]?.start||0,end:now,done:c.done,total:c.total};
    if(!h.days[day]&&day>=h.startedAt&&day<=h.latestDay)h.days[day]={facts:[],claims:[],note:''};
    creditMain(state,day);
    if(day===h.latestDay)awardRecords(h,day,recordIds);
    return clearGates(h);
  })};
}
/** Days in a row with a finished main quest. Planned rest days never break the chain. */
export function streak(state,today){
  const h=state.hunter;if(!h.startedAt)return 0;
  let n=0,day=mainClaimed(h,today)?today:addDays(today,-1);
  while(day>=h.startedAt){if(mainClaimed(h,day))n++;else if(!isPlannedRest(state,day))break;day=addDays(day,-1);}
  return n;
}
export function questsFor(state,today){const h=state.hunter,d=h.days[today]||{facts:[],claims:[]},side=sideQuest(h,today),blocked=today<h.latestDay;
  const lvl=levelInfo(totalXp(h)).level,drill=DRILLS[(serial(today)+3)%DRILLS.length],goal=Number(state.profile?.waterGoal)||2000,water=state.water?.[today]||0;
  const focus=xp=>boosted(h,'focus',xp),target=drillTarget(drill,lvl);
  const finished=earnedWorkoutXp(state,today),planned=scheduledPrograms(state,today),rested=d.facts.includes('rest');
  const mainXp=finished||(rested?restXp(h):planned.length?Math.max(...planned.map(p=>workoutXp(state,today,p))):restXp(h));
  const base=[
    {id:'checkin',name:'Günlük giriş',text:'Uygulamayı açman yeterli.',xp:focus(REWARDS.checkin),ready:d.facts.includes('checkin'),icon:'house'},
    {id:'main',name:finished?'Antrenman tamam':rested?'Dinlenme günü':planned[0]?.name||'Antrenman ya da dinlenme',text:'',xp:mainXp,ready:rested||finished>0,icon:rested&&!finished?'moon':'dumbbell'},
    {id:'hydrate',name:'Su hedefi',text:'',xp:boosted(h,'resolve',hydrateXp(lvl)),ready:water>=goal,icon:'droplet'},
    {id:'drill',name:`${target} ${drill.unit}`,text:'Gerekirse setlere böl. Hedef seviyenle birlikte büyür.',xp:focus(drillXp(lvl)),ready:d.facts.includes('drill'),icon:drill.icon},
    {id:'guide',name:'Bir hareketin formuna bak',text:'Hareketler listesinden ya da antrenmanda “Nasıl yapılır?”dan aç.',xp:focus(REWARDS.guide),ready:d.facts.includes('guide'),icon:'book-open'},
  ];
  if(side)base.push({id:'side',name:side.name,text:side.text,xp:focus(REWARDS.side),ready:d.facts.includes('side'),icon:side.icon,locked:!side.unlocked,note:side.id==='reflection'});
  return base.map(q=>({...q,claimed:d.claims.includes(q.id),blocked}));
}
export function recordFact(h,today,fact,note=''){
  if(!ensureDay(h,today))throw Error('Cihaz tarihi geriye alınmış. Tarihi kontrol et; kazanılmış XP korunuyor.');
  if(!['checkin','guide','rest','side','drill'].includes(fact))throw Error('Görev tanınmadı.');
  const d=h.days[today];if(fact==='side'){
    const q=sideQuest(h,today);if(!q?.unlocked)throw Error('Yan görev henüz açılmadı.');
    if(q.id==='reflection'&&note.trim().length<10)throw Error('Günlüğüne en az 10 karakter yaz.');
    d.note=note.trim().slice(0,400);
  }
  if(!d.facts.includes(fact))d.facts.push(fact);
}
export function claimQuest(state,today,id){
  const h=state.hunter;if(!ensureDay(h,today))throw Error('Cihaz tarihini kontrol et.');
  const q=questsFor(state,today).find(q=>q.id===id);
  if(!q||q.locked||q.claimed||!q.ready)throw Error('Bu görev için ödül alınamıyor.');
  const r=measure(h,()=>{h.days[today].claims.push(id);(h.days[today].xp||={})[id]=q.xp;return clearGates(h);});
  return {...r,bossDefeated:r.gates>0};
}
export function spendPoint(h,stat){if(!STATS.some(s=>s.id===stat)||freePoints(h)<=0)throw Error('Dağıtılabilir puanın yok.');h.points[stat]++;}
export function validateHunter(value){
  if(value===undefined)return emptyHunter();
  const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
  const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number(v.slice(0,4))>=2000&&Number(v.slice(0,4))<=9998&&fromSerial(serial(v))===v;
  const fail=()=>{throw Error('Karakter kaydı geçersiz.');};
  if(!obj(value)||![1,2].includes(value.version)||!HUNTER_STYLES.includes(value.style)||!['rookie','steady','breaker','awakened'].includes(value.title)||!obj(value.points)||!obj(value.days)||!obj(value.bosses))fail();
  if(value.version===1&&(!Number.isInteger(value.armor)||value.armor<0||value.armor>3))fail();
  if(!((value.startedAt===''&&value.latestDay==='')||(date(value.startedAt)&&date(value.latestDay)&&value.startedAt<=value.latestDay)))fail();
  if(Object.keys(value.days).length>40000||Object.keys(value.bosses).length>6000)fail();
  const h={...emptyHunter(),startedAt:value.startedAt,latestDay:value.latestDay,style:value.style,title:value.title};
  for(const [day,d] of Object.entries(value.days)){
    if(!date(day)||day<h.startedAt||day>h.latestDay||!obj(d)||!Array.isArray(d.facts)||!Array.isArray(d.claims)||new Set(d.facts).size!==d.facts.length||new Set(d.claims).size!==d.claims.length||!d.facts.every(x=>['checkin','guide','rest','side','drill'].includes(x))||!d.claims.every(x=>Object.hasOwn(REWARDS,x))||typeof d.note!=='string'||d.note.length>400)fail();
    if(d.xp!==undefined&&(!obj(d.xp)||!Object.entries(d.xp).every(([k,v])=>d.claims.includes(k)&&Number.isInteger(v)&&v>=0&&v<=3000)))fail();
    h.days[day]={facts:[...d.facts],claims:[...d.claims],note:d.note,...(d.xp?{xp:{...d.xp}}:{})};
  }
  if(!h.startedAt&&Object.keys(h.days).length)fail();
  for(const [week,v] of Object.entries(value.bosses)){if(!date(week)||weekKey(week)!==week||week<weekKey(h.startedAt||'2000-01-03')||week>h.latestDay||v!==true)fail();h.bosses[week]=true;const b=bossInfo(h,week);if(b.count<b.target)fail();}
  const records=value.records??[];
  if(!Array.isArray(records)||records.length>100000||new Set(records).size!==records.length)fail();
  const perDay={};
  for(const r of records){const [day,exercise,...rest]=String(r).split(':');if(typeof r!=='string'||rest.length||!date(day)||!h.startedAt||day<h.startedAt||day>h.latestDay||!/^[A-Za-z0-9_-]{1,160}$/.test(exercise||'')||(perDay[day]=(perDay[day]||0)+1)>DAILY_RECORDS)fail();}
  h.records=[...records];
  const info=levelInfo(totalXp(h));for(const k of ['power','focus','resolve']){if(!Number.isInteger(value.points[k])||value.points[k]<0)fail();h.points[k]=value.points[k];}
  // Validate old armor with the original thresholds, then retire that field.
  if(value.version===1&&value.armor>[1,5,15,30].reduce((n,l,i)=>info.level>=l?i:n,0))fail();
  if(Object.values(h.points).reduce((a,b)=>a+b,0)>(info.level-1)*3||!titlesFor(h).some(t=>t.id===h.title&&t.unlocked))fail();
  return h;
}
