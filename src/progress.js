// Kilo/tekrar kayıtlarından geçmiş ve rekor hesapları. Yalnızca "yapıldı" işaretli setler sayılır.
const num=v=>Number.isFinite(v)?v:0;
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
    maxReps:Math.max(...sets.map(s=>s.reps)),
    volume:sets.reduce((n,s)=>n+s.kg*s.reps,0)}));
}
export const lastSession=(state,id,before)=>exerciseHistory(state,id).filter(h=>h.date<before).at(-1)||null;
/** Rekor: önceki günlerin en iyisini geçmek. İlk antrenman rekor sayılmaz. */
export function recordFor(state,id,date){
  const all=exerciseHistory(state,id),today=all.find(h=>h.date===date),past=all.filter(h=>h.date<date);
  if(!today||!past.length)return null;
  const bestKg=Math.max(...past.map(h=>h.maxKg));
  if(today.maxKg>bestKg)return {type:'kg',value:today.maxKg,previous:bestKg};
  if(today.maxKg===0&&bestKg===0){const best=Math.max(...past.map(h=>h.maxReps));if(today.maxReps>best)return {type:'reps',value:today.maxReps,previous:best};}
  return null;
}
export const trainedExercises=state=>[...new Set(Object.keys(state.logs||{}).filter(k=>state.completed[k]).map(k=>k.split(':')[2]))];
export function workoutDays(state){
  const days=new Map();
  for(const [key,done] of Object.entries(state.completed)){
    if(!done)continue;
    const [date,,exercise]=key.split(':'),log=state.logs?.[key];
    if(!days.has(date))days.set(date,{date,sets:0,volume:0,exercises:new Set()});
    const d=days.get(date);d.sets++;d.exercises.add(exercise);d.volume+=num(log?.kg)*num(log?.reps);
  }
  return [...days.values()].sort((a,b)=>b.date.localeCompare(a.date)).map(d=>({...d,exercises:[...d.exercises]}));
}
export const unitFor=reps=>/dk/.test(reps)?'dakika':/sn/.test(reps)?'saniye':'tekrar';
