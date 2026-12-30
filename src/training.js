// Which workout belongs to which day, how much of it is done, and what comes next. Pure functions over the saved state.
import {weekIndex,isComeback,planInfo} from './comeback.js';
import {addDays,weekdayOf,weekDays} from './dates.js';
/** A closed workout counts once this share of its sets is done, so one busy machine does not void the day. */
export const DONE_RATIO=.7;
export const sessionKey=(date,programId)=>`${date}:${programId}`;
export const exercisesOn=(program,date)=>isComeback(program)?program.weeks[weekIndex(program,date)]:program.exercises;
export function completion(state,date,program){
  const items=exercisesOn(program,date),total=items.reduce((n,e)=>n+e.sets,0);
  const done=items.reduce((n,e)=>n+Array.from({length:e.sets},(_,i)=>state.completed[`${date}:${program.id}:${e.id}:${i}`]?1:0).reduce((a,b)=>a+b,0),0);
  return {done,total,percent:total?Math.round(done/total*100):0};
}
/** Live progress, or the frozen result once the workout was closed (later program edits do not rewrite history). */
export function sessionOf(state,date,program){
  const saved=state.sessions?.[sessionKey(date,program.id)],live=completion(state,date,program);
  const {done,total}=saved?.end?saved:live;
  return {done,total,percent:total?Math.round(done/total*100):0,start:saved?.start||0,end:saved?.end||0,closed:!!saved?.end,
    finished:total>0&&(done===total||!!saved?.end&&done/total>=DONE_RATIO)};
}
export function agendaFor(state,date){
  const weekday=weekdayOf(date);
  const recurring=state.programs.filter(p=>p.days.includes(weekday)&&(!p.startDate||date>=p.startDate)).map(p=>({id:`program-${p.id}`,title:p.name,time:p.time,date,programId:p.id,recurring:true}));
  return [...recurring,...state.events.filter(e=>e.date===date)].sort((a,b)=>a.time.localeCompare(b.time));
}
export function scheduledPrograms(state,date){
  const ids=new Set(agendaFor(state,date).map(e=>e.programId).filter(Boolean));
  return state.programs.filter(p=>ids.has(p.id));
}
/** True on a free day of an active weekly schedule; false when there is no schedule at all. */
export const isPlannedRest=(state,date)=>state.programs.some(p=>p.days.length&&(!p.startDate||p.startDate<=date))&&!scheduledPrograms(state,date).length;
const trainedIndex=state=>{const days=new Map();for(const [k,v] of Object.entries(state.completed))if(v){const d=k.slice(0,10);days.set(d,(days.get(d)||0)+1);}return days;};
/** 'done' | 'partial' | 'missed' | 'planned' | 'rest' | 'free' for calendar marks. */
export function dayStatus(state,date,today,trained=trainedIndex(state)){
  const planned=scheduledPrograms(state,date),sets=trained.get(date)||0;
  if(sets){
    if(state.programs.some(p=>sessionOf(state,date,p).finished))return 'done';
    const known=state.programs.some(p=>sessionOf(state,date,p).done>0);
    return known?'partial':'done';                      // sets of a deleted program still count as a trained day
  }
  if(planned.length)return date<today?'missed':'planned';
  return isPlannedRest(state,date)?'rest':'free';
}
export const calendarStatus=(state,dates,today)=>{const trained=trainedIndex(state);return new Map(dates.map(d=>[d,dayStatus(state,d,today,trained)]));};
export function nextSession(state,today){
  for(let i=1;i<=14;i++){const date=addDays(today,i),program=scheduledPrograms(state,date)[0];if(program)return {date,program};}
  return null;
}
/** A scheduled workout of the last two days that was never started or made up since. */
export function missedSession(state,today){
  for(const n of [1,2]){
    const date=addDays(today,-n);
    const program=scheduledPrograms(state,date).find(p=>Array.from({length:n+1},(_,i)=>addDays(date,i)).every(d=>!sessionOf(state,d,p).done));
    if(program)return {date,program};
  }
  return null;
}
/** Rough duration: work, rest and set-up between exercises plus a short warm-up. */
export function estimateMinutes(items){
  const seconds=items.reduce((s,e)=>{
    const n=Number(String(e.reps).match(/\d+/)?.[0]||10),sides=/taraf/.test(e.reps)?2:1;
    const work=/dk/.test(e.reps)?n*60:/sn/.test(e.reps)?n*sides:n*sides*3.5;
    return s+e.sets*work+Math.max(0,e.sets-1)*e.rest+90;
  },300);
  return Math.max(5,Math.round(seconds/300)*5);
}
export const LEVEL_TEXT={'Başlangıç':'başlangıç seviyesi','Orta':'orta seviye','İleri':'ileri seviye'};
/** Days the person trains: the saved choice, or the days of the current programs (2–5), or null. */
export function trainingDays(state){
  if(state.profile.trainingDays)return state.profile.trainingDays;
  const days=[...new Set(state.programs.flatMap(p=>p.days))];return days.length>=2&&days.length<=5?days:null;
}
export const setCount=items=>items.reduce((n,e)=>n+e.sets,0);
/** Workouts, sets and lifted volume of one Monday-first week. */
export function weekStats(state,date,skipVolume=()=>false){
  const days=weekDays(date),set=new Set(days);let sets=0,volume=0;const trained=new Set();
  for(const [k,v] of Object.entries(state.completed)){
    const [d,,exercise]=k.split(':');if(!v||!set.has(d))continue;
    sets++;trained.add(d);const log=state.logs?.[k];if(log&&!skipVolume(exercise))volume+=(log.kg||0)*(log.reps||0);
  }
  const planned=days.reduce((n,d)=>n+scheduledPrograms(state,d).length,0);
  return {workouts:trained.size,planned,sets,volume};
}
/** Finished and planned sets per muscle group in the week of `date`. */
export function setsByGroup(state,date,groupOf){
  const days=weekDays(date),set=new Set(days),out=new Map();
  const add=(group,key,n)=>{if(!group)return;const row=out.get(group)||{group,done:0,planned:0};row[key]+=n;out.set(group,row);};
  for(const [k,v] of Object.entries(state.completed)){const [d,,exercise]=k.split(':');if(v&&set.has(d))add(groupOf(exercise),'done',1);}
  for(const d of days)for(const p of scheduledPrograms(state,d))for(const e of exercisesOn(p,d))add(groupOf(e.id),'planned',e.sets);
  return [...out.values()].sort((a,b)=>Math.max(b.planned,b.done)-Math.max(a.planned,a.done));
}
/**
 * How many plan weeks in a row, right before the current one, had fewer than half of their workouts done.
 * 0 when this week already has training: the person is back on track then.
 */
export function missedPlanWeeks(state,date){
  const info=planInfo(state,date);if(!info||info.finished)return 0;
  const trained=(from,p)=>Array.from({length:7},(_,i)=>addDays(from,i)).some(d=>d<=date&&sessionOf(state,d,p).done>0);
  if(info.programs.some(p=>trained(info.weekStart,p)))return 0;
  let missed=0;
  while(missed<info.week){
    const from=addDays(info.weekStart,-7*(missed+1));
    if(info.programs.filter(p=>trained(from,p)).length>=info.programs.length/2)break;
    missed++;
  }
  return missed;
}
/** What the home screen should offer today: {kind, program, session}. */
export function todayWorkout(state,today){
  const all=state.programs.map(program=>({program,session:sessionOf(state,today,program)})),planned=new Set(scheduledPrograms(state,today).map(p=>p.id));
  const active=all.find(x=>x.session.done>0&&!x.session.finished&&!x.session.closed)||all.find(x=>x.session.start&&!x.session.end&&!x.session.finished);
  if(active)return {kind:'active',...active};
  const open=all.find(x=>planned.has(x.program.id)&&!x.session.finished&&!x.session.closed);
  if(open)return {kind:'planned',...open};
  const done=all.filter(x=>x.session.finished||x.session.closed).sort((a,b)=>b.session.end-a.session.end)[0];
  if(done)return {kind:done.session.finished?'done':'short',...done};
  if(!state.programs.length)return {kind:'none'};
  return {kind:isPlannedRest(state,today)?'rest':'free'};
}
