// Kilo/tekrar kayıtlarından geçmiş, rekor ve bir sonraki ağırlık önerisi. Yalnızca "yapıldı" işaretli setler sayılır.
const num=v=>Number.isFinite(v)?v:0;
/** Destekli hareketlerde yazılan kilo makinenin yardımıdır: azalması gelişmedir, hacme katılmaz. */
const ASSISTED=new Set(['assisted-pull-up','assisted-dip','band-assisted-pull-up']);
export const isAssisted=id=>ASSISTED.has(id);
export function exerciseHistory(state,id){
  const byDate=new Map();
  for(const [key,log] of Object.entries(state.logs||{})){
    const [date,,exercise,set]=key.split(':');
    if(exercise!==id||!state.completed[key])continue;
    if(!byDate.has(date))byDate.set(date,[]);
    byDate.get(date).push({kg:num(log.kg),reps:num(log.reps),set:Number(set),key});
  }
  return [...byDate].sort(([a],[b])=>a.localeCompare(b)).map(([date,sets])=>({date,
    sets:sets.sort((a,b)=>a.set-b.set),
    maxKg:Math.max(...sets.map(s=>s.kg)),
    minKg:Math.min(...sets.map(s=>s.kg)),
    maxReps:Math.max(...sets.map(s=>s.reps)),
    volume:isAssisted(id)?0:sets.reduce((n,s)=>n+s.kg*s.reps,0)}));
}
export const lastSession=(state,id,before)=>exerciseHistory(state,id).filter(h=>h.date<before).at(-1)||null;
const repsAt=(sessions,kg)=>Math.max(0,...sessions.flatMap(h=>h.sets).filter(s=>s.kg===kg).map(s=>s.reps));
/** Rekor: önceki günlerin en iyisini geçmek. Daha ağır kilo ya da en ağır kiloda daha çok tekrar sayılır; ilk antrenman sayılmaz. */
export function recordFor(state,id,date){
  const all=exerciseHistory(state,id),today=all.find(h=>h.date===date),past=all.filter(h=>h.date<date);
  if(!today||!past.length)return null;
  const best=isAssisted(id)?Math.min(...past.map(h=>h.minKg)):Math.max(...past.map(h=>h.maxKg)),now=isAssisted(id)?today.minKg:today.maxKg;
  if(isAssisted(id)?now<best:now>best)return {type:'kg',value:now,previous:best};
  if(now!==best)return null;
  const before=repsAt(past,best),reps=repsAt([today],best);
  return reps>before?{type:'reps',value:reps,previous:before,kg:best}:null;
}
export const trainedExercises=state=>[...new Set(Object.keys(state.logs||{}).filter(k=>state.completed[k]).map(k=>k.split(':')[2]))];
export function workoutDays(state){
  const days=new Map();
  for(const [key,done] of Object.entries(state.completed)){
    if(!done)continue;
    const [date,program,exercise]=key.split(':'),log=state.logs?.[key];
    if(!days.has(date))days.set(date,{date,sets:0,volume:0,exercises:new Set(),programs:new Set()});
    const d=days.get(date);d.sets++;d.exercises.add(exercise);d.programs.add(program);if(!isAssisted(exercise))d.volume+=num(log?.kg)*num(log?.reps);
  }
  return [...days.values()].sort((a,b)=>b.date.localeCompare(a.date)).map(d=>({...d,exercises:[...d.exercises],programs:[...d.programs]}));
}
export const unitFor=reps=>/dk/.test(reps)?'dakika':/sn/.test(reps)?'saniye':'tekrar';
/** Hangi kilo kutusu gösterilsin: null ise hareket ağırlıksızdır (kardiyo, süre). */
export function loadLabel(exercise,reps){
  if(!exercise)return 'kg';
  if(exercise.group==='Kardiyo'||/dk/.test(reps))return null;
  if(isAssisted(exercise.id))return exercise.equipment==='Bant'?null:'destek kg';
  if(exercise.equipment==='Bant')return null;
  if(exercise.equipment==='Vücut ağırlığı')return /sn/.test(reps)?null:'ek kg';
  return exercise.equipment==='Dambıl'?'kg (tek)':'kg';
}
const LOAD_STEP={'Dambıl':2,Kettlebell:4};
export const loadStep=equipment=>LOAD_STEP[equipment]||2.5;
/**
 * Çift aşamalı ilerleme: geçen sefer bütün setler bugünkü aralığın üstüne ulaştıysa ağırlık artar.
 * Bir sonraki ağırlıkta alt sınıra ulaşmak Epley tahminine göre mümkün görünmüyorsa önce tekrar artırılır.
 * Döner: {kind:'up'|'reps'|'down'|'same', kg, from, low, high} ya da null.
 */
export function nextLoad(state,exercise,reps,date){
  const range=/^(\d+)\s*[–-]\s*(\d+)/.exec(reps),last=lastSession(state,exercise.id,date);
  if(!range||/sn|dk/.test(reps)||!last||!last.maxKg||!last.sets.every(s=>s.reps))return null;
  const low=Number(range[1]),high=Number(range[2]),step=loadStep(exercise.equipment),assisted=isAssisted(exercise.id);
  const from=assisted?last.minKg:last.maxKg,worst=Math.min(...last.sets.map(s=>s.reps)),base={from,low,high,worst};
  if(worst>=high){
    if(assisted)return {...base,kind:'up',kg:Math.max(0,from-step)};
    const reachable=from*(1+worst/30)/(1+low/30),steps=Math.floor((reachable-from)/step+1e-9);
    if(steps<1)return {...base,kind:'reps',kg:from};
    const limit=Math.max(step,Math.floor(from*.1/step)*step);         // one jump never exceeds a tenth
    return {...base,kind:'up',kg:from+Math.min(steps*step,limit)};
  }
  if(last.sets.filter(s=>s.reps<low-1).length*2>last.sets.length)return {...base,kind:'down',kg:assisted?from+step:Math.max(step,from-step)};
  return {...base,kind:'same',kg:from};
}
/** Body weight points oldest first, plus the weekly pace of the last four weeks. */
export function weightTrend(weights){
  const points=Object.entries(weights||{}).sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}));
  if(points.length<2)return {points,perWeek:null};
  const last=points.at(-1),days=(a,b)=>(new Date(`${b}T12:00:00`)-new Date(`${a}T12:00:00`))/864e5;
  const from=points.find(p=>days(p.date,last.date)<=28)||points[0],span=days(from.date,last.date);
  return {points,perWeek:span>=6?(last.value-from.value)/span*7:null};
}
