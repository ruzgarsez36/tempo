// 4 haftalık "kas hafızası dönüş planı": Salı, Perşembe, Cuma, Pazar.
// Her hafta set/tekrar kendiliğinden artar (syncWeeks), kayıtlar ve geçmiş korunur.
const M=(id,rest=90)=>({id,kind:'main',rest});
const A=(id,rest=60)=>({id,kind:'acc',rest});
const C=(id,reps,rest=45)=>({id,kind:'core',reps,rest});
const DAYS=[
  {key:'ust-a',label:'Üst A · göğüs + sırt',days:[2],ex:[M('barbell-bench-press'),M('lat-pulldown'),A('incline-dumbbell-press'),A('seated-cable-row'),A('dumbbell-lateral-raise'),A('triceps-pushdown')]},
  {key:'alt-a',label:'Alt A · bacak',days:[4],ex:[M('leg-press'),M('dumbbell-rdl'),A('bulgarian-split-squat'),A('leg-extension'),A('seated-leg-curl'),A('standing-calf-raise'),C('dead-bug','12')]},
  {key:'ust-b',label:'Üst B · omuz + kol',days:[5],ex:[M('machine-shoulder-press'),M('chest-supported-row'),A('pec-deck'),A('face-pull'),A('dumbbell-curl'),A('cable-overhead-triceps')]},
  {key:'alt-b',label:'Alt B · kalça + karın',days:[0],ex:[M('goblet-squat'),M('machine-hip-thrust'),A('lying-leg-curl'),A('dumbbell-calf-raise'),C('hollow-hold','20 sn'),C('knee-plank','30 sn'),A('incline-treadmill-walk',30)]},
];
export const COMEBACK_WEEKS=[
  {name:'Hafta 1 · Giriş',main:[2,'12–15'],acc:[2,'12–15']},
  {name:'Hafta 2 · Hacim',main:[3,'10–12'],acc:[2,'12–15']},
  {name:'Hafta 3 · Güç',main:[4,'8–10'],acc:[3,'10–12']},
  {name:'Hafta 4 · Zirve',main:[4,'6–8'],acc:[3,'10–12']},
];
const row=(e,w)=>{
  if(e.kind==='core')return {id:e.id,sets:w===0?2:3,reps:e.reps,rest:e.rest};
  if(e.id==='incline-treadmill-walk')return {id:e.id,sets:1,reps:`${10+w*5} dk`,rest:0};
  const [sets,reps]=COMEBACK_WEEKS[w][e.kind];return {id:e.id,sets,reps,rest:e.kind==='main'?90:60};
};
export const isComeback=p=>Array.isArray(p.weeks);
export function weekIndex(p,date){const a=new Date(`${p.startDate}T12:00:00`),b=new Date(`${date}T12:00:00`);return Math.max(0,Math.min(3,Math.floor((b-a)/864e5/7)));}
const title=(p,w)=>`Dönüş H${w+1} · ${p.label}`;
export function comebackPrograms(uid,today,time='18:00'){
  return DAYS.map(d=>{const p={id:uid(),label:d.label,startDate:today,days:d.days,time,notify:true,week:0,weeks:COMEBACK_WEEKS.map((_,w)=>d.ex.map(e=>row(e,w)))};
    return {...p,name:title(p,0),exercises:structuredClone(p.weeks[0])};});
}
// Hafta değişince programın set/tekrarlarını günceller. Değiştiyse true döner.
export function syncWeeks(state,date){let changed=false;
  for(const p of state.programs){if(!isComeback(p))continue;const w=Math.min(weekIndex(p,date),p.weeks.length-1);
    if(p.week===w)continue;p.week=w;p.name=title(p,w);p.exercises=structuredClone(p.weeks[w]);changed=true;}
  return changed;}
export const hasComeback=state=>state.programs.some(isComeback);
