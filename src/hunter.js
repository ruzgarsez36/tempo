// All progression is local. Rewards are a once-per-day ledger, not a counter on clicks.
import {stageForLevel} from './fighter-stages.js';
export const RECORD_XP=25, DAILY_RECORDS=3;
export const HUNTER_STYLES=['sentinel','oracle','vanguard'];
export const REWARDS={checkin:20,guide:30,main:120,side:45,drill:30,hydrate:25};
// Optional hook: main.js supplies a program-difficulty rater so workout XP follows the program.
let rater=null;export const setProgramRater=fn=>{rater=fn;};
export const DRILLS=[
  {id:'pushup',name:'Şınav görevi',unit:'şınav',base:10,icon:'dumbbell'},
  {id:'squat',name:'Squat görevi',unit:'squat',base:20,icon:'footprints'},
  {id:'plank',name:'Plank görevi',unit:'saniye plank',base:20,icon:'timer'},
  {id:'lunge',name:'Lunge görevi',unit:'lunge (her bacak)',base:10,icon:'move-down'},
  {id:'crunch',name:'Karın görevi',unit:'mekik',base:15,icon:'activity'},
  {id:'burpee',name:'Burpee görevi',unit:'burpee',base:5,icon:'zap'},
];
export const drillTarget=(drill,level)=>Math.round(drill.base*(1+Math.min(level,90)/30));
export const drillXp=level=>Math.round(30*(1+level/25));
export const hydrateXp=level=>Math.round(25*(1+level/40));
export const SIDE_QUESTS=[
  {id:'kit',name:'Sefer hazırlığı',text:'Bir sonraki antrenmanın için kıyafetini ve ekipmanını hazırla.',action:'Hazırladım',icon:'backpack'},
  {id:'reflection',name:'Avcının günlüğü',text:'Bugün iyi giden bir şeyi veya bir sonraki adımını yaz.',action:'Günlüğü yaz',icon:'notebook-pen'},
  {id:'break',name:'Sessiz bölge',text:'Ekrandan uzaklaşıp kısa bir mola ver. Omuzlarını rahat bırak.',action:'Molamı verdim',icon:'moon'},
  {id:'rest-plan',name:'Kamp ateşi',text:'Bu akşam dinlenmeye ayıracağın zamanı belirle. Ek antrenman gerekmiyor.',action:'Zaman ayırdım',icon:'flame'},
  {id:'space',name:'Güvenli alan',text:'Antrenman alanını kontrol et; yerdeki engelleri kaldır, ekipmanın sağlamlığını gözden geçir.',action:'Kontrol ettim',icon:'shield-check'},
  {id:'reflection',name:'Bir sonraki adım',text:'Programında sürdürmek istediğin bir alışkanlığı günlüğüne yaz.',action:'Günlüğü yaz',icon:'notebook-pen'},
];
export const localDay=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const serial=d=>Date.UTC(...[Number(d.slice(0,4)),Number(d.slice(5,7))-1,Number(d.slice(8,10))])/86400000;
const fromSerial=n=>new Date(n*86400000).toISOString().slice(0,10);
export const weekKey=d=>fromSerial(serial(d)-(new Date(serial(d)*86400000).getUTCDay()+6)%7);
// Pace: a steady trainee reaches level 25 in ~2 months, 50 in ~7 and 75 (Pro) in ~14 months.
export const xpForLevel=l=>Math.round(100000*(Math.max(0,l-1)/74)**1.7);
export function levelInfo(xp=0){let lo=1,hi=2;while(xpForLevel(hi)<=xp)hi*=2;while(lo+1<hi){const m=Math.floor((lo+hi)/2);if(xpForLevel(m)<=xp)lo=m;else hi=m;}const start=xpForLevel(lo),needed=xpForLevel(lo+1)-start;return {level:lo,xp,progress:xp-start,needed,percent:Math.min(100,(xp-start)/needed*100),rank:stageForLevel(lo).code};}
export const emptyHunter=()=>({version:2,startedAt:'',latestDay:'',style:'sentinel',title:'rookie',points:{power:0,focus:0,resolve:0},days:{},bosses:{},records:[]});
export const claimXp=(d,k)=>Number.isInteger(d.xp?.[k])?d.xp[k]:REWARDS[k];
export const dayXp=d=>d.claims.reduce((a,k)=>a+claimXp(d,k),0);
export const totalXp=h=>Object.values(h.days).reduce((n,d)=>n+dayXp(d),0)+Object.keys(h.bosses).length*180+(h.records?.length||0)*RECORD_XP;
/** Her rekor bir kez ödüllenir; günde en fazla 3. Her biri antrenmandan gelen +1 güçtür. */
export function awardRecords(h,today,exerciseIds){
  if(!exerciseIds.length||!ensureDay(h,today))return null;
  h.records||=[];let count=0;
  for(const id of exerciseIds){const key=`${today}:${id}`;if(h.records.includes(key)||h.records.filter(r=>r.startsWith(`${today}:`)).length>=DAILY_RECORDS)continue;h.records.push(key);count++;}
  return count?{count,xp:count*RECORD_XP}:null;
}
export const mainDays=h=>Object.values(h.days).filter(d=>d.claims.includes('main')).length;
export const titlesFor=h=>[{id:'rookie',name:'Yeni uyanan',unlocked:true},{id:'steady',name:'Kararlı yolcu',unlocked:mainDays(h)>=7},{id:'breaker',name:'Kapı kıran',unlocked:Object.keys(h.bosses).length>0},{id:'awakened',name:'Uyanmış avcı',unlocked:levelInfo(totalXp(h)).level>=10}];
export function ensureDay(h,today){
  if(!h.startedAt)h.startedAt=today;
  if(today<h.latestDay)return false;
  h.latestDay=today;
  if(!h.days[today])h.days[today]={facts:[],claims:[],note:''};
  return true;
}
export function bossInfo(h,today){const week=weekKey(today),target=week===weekKey(h.startedAt||today)?Math.min(5,7-(serial(h.startedAt||today)-serial(week))):5;
  const count=Object.entries(h.days).filter(([date,d])=>weekKey(date)===week&&d.claims.includes('main')).length;
  const floor=Math.max(1,Math.floor((serial(week)-serial(weekKey(h.startedAt||today)))/7)+1);
  const names=['Kristal Muhafız','Gölge Nöbetçisi','Boşluk Şövalyesi','Gece Ejderi'];
  return {week,target,count:Math.min(count,target),floor,name:names[(floor-1)%names.length],defeated:!!h.bosses[week],hp:Math.max(0,target-count),reward:180};
}
export function sideQuest(h,today){
  const dayIndex=Math.max(0,serial(today)-serial(h.startedAt||today));
  if(dayIndex%3===1)return null;
  return {...SIDE_QUESTS[(dayIndex+Math.floor(serial(today)/7))%SIDE_QUESTS.length],unlocked:!!h.days[today]?.claims.length};
}
function workoutDoneFor(state,today,p){return p.exercises.length&&p.exercises.every(e=>Array.from({length:e.sets},(_,i)=>state.completed[`${today}:${p.id}:${e.id}:${i}`]===true).every(Boolean));}
function workoutDone(state,today){return state.programs.some(p=>workoutDoneFor(state,today,p));}
export function questsFor(state,today){const h=state.hunter,d=h.days[today]||{facts:[],claims:[]},side=sideQuest(h,today),blocked=today<h.latestDay;
  const base=[
    {id:'checkin',name:'Sisteme bağlan',text:'Bugünkü durumunu kontrol et ve gününe bir niyet belirle.',xp:20,ready:d.facts.includes('checkin'),action:'Günü başlat',icon:'scan-line'},
    {id:'guide',name:'Tekniğini keskinleştir',text:'Kütüphaneden bir hareketin form rehberini incele, ardından okuduğunu işaretle.',xp:30,ready:d.facts.includes('guide'),action:'Rehbere git',icon:'book-open'},
    {id:'main',name:d.facts.includes('rest')?'Toparlanma protokolü':'Günün ana görevi',text:d.facts.includes('rest')?'Bugün dinlenmeye öncelik verdin. Bu da planının bir parçası.':'Planındaki bir antrenmanı tamamla veya bugün dinlenmeyi seç. Günlük tek ana görev ödülü.',xp:120,ready:d.facts.includes('rest')||workoutDone(state,today),action:'Antrenmanlara git',icon:d.facts.includes('rest')?'moon':'dumbbell'},
  ];
  const lvl=levelInfo(totalXp(h)).level,drill=DRILLS[(serial(today)+3)%DRILLS.length],goal=Number(state.profile?.waterGoal)||2000,water=state.water?.[today]||0;
  const main=base[2],rated=rater?state.programs.filter(p=>p.exercises.length).map(p=>({p,r:rater(p)})).filter(x=>x.r.xp):[];
  if(rater){
    if(d.facts.includes('rest'))main.xp=60;
    else{const doneP=rated.filter(x=>workoutDoneFor(state,today,x.p));main.xp=doneP.length?Math.max(...doneP.map(x=>x.r.xp)):(rated[0]?.r.xp||120);if(!doneP.length&&rated.length)main.text='Programın zorluğuna göre '+Math.min(...rated.map(x=>x.r.xp))+'–'+Math.max(...rated.map(x=>x.r.xp))+' XP. Bir antrenmanı bitir veya dinlenmeyi seç (60 XP).';}
  }
  base.push({id:'drill',name:drill.name,text:`Bugün ${drillTarget(drill,lvl)} ${drill.unit} yap. Hedef seviyenle birlikte büyür.`,xp:drillXp(lvl),ready:d.facts.includes('drill'),action:'Yaptım',icon:drill.icon,drill:{...drill,target:drillTarget(drill,lvl)}});
  base.push({id:'hydrate',name:'Su hedefi',text:`Bugünkü su hedefine ulaş (${goal} ml). Su ekranından ekle; hedef dolunca ödül otomatik açılır.`,xp:hydrateXp(lvl),ready:water>=goal,action:'Suya git',icon:'droplet',progress:Math.min(100,water/goal*100)});
  if(side)base.push({id:'side',name:side.name,text:side.text,xp:45,ready:d.facts.includes('side'),action:side.action,icon:side.icon,locked:!side.unlocked,side});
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
  const before=levelInfo(totalXp(h));h.days[today].claims.push(id);(h.days[today].xp||={})[id]=q.xp;
  let earned=q.xp;const boss=bossInfo(h,today);
  if(!boss.defeated&&boss.count>=boss.target){h.bosses[boss.week]=true;earned+=180;}
  const after=levelInfo(totalXp(h));
  return {earned,before:before.level,after:after.level,bossDefeated:!boss.defeated&&boss.count>=boss.target};
}
export function spendPoint(h,stat){const info=levelInfo(totalXp(h)),spent=Object.values(h.points).reduce((a,b)=>a+b,0);if(!['power','focus','resolve'].includes(stat)||spent>=(info.level-1)*3)throw Error('Dağıtılabilir stat puanın yok.');h.points[stat]++;}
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
