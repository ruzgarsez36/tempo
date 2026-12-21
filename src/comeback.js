// Dönüş planları: her hafta set/tekrar kendiliğinden artar (syncWeeks); kayıtlar ve geçmiş korunur.
const M=(id,rest=90)=>({id,kind:'main',rest});
const A=(id,rest=60)=>({id,kind:'acc',rest});
const C=(id,reps,rest=45)=>({id,kind:'core',reps,rest});
export const PLANS={
  sob:{
    title:'Sırt · Omuz · Biceps dönüşü',
    weeks:[
      {name:'Hafta 1 · Giriş',main:[2,'12–15'],acc:[2,'12–15']},
      {name:'Hafta 2 · Hacim',main:[3,'10–12'],acc:[3,'12–15']},
      {name:'Hafta 3 · Hacim+',main:[4,'10–12'],acc:[3,'12–15']},
      {name:'Hafta 4 · Güç',main:[4,'8–10'],acc:[3,'10–12']},
      {name:'Hafta 5 · Zirve',main:[4,'6–8'],acc:[4,'10–12']},
      {name:'Hafta 6 · Zirve 2',main:[5,'6–8'],acc:[4,'10–12']},
    ],
    days:[
      {label:'Sırt A · genişlik + biceps',days:[2],ex:[M('lat-pulldown'),M('chest-supported-row'),A('single-arm-cable-row'),A('straight-arm-pulldown'),A('face-pull'),A('ez-bar-curl'),A('incline-dumbbell-curl')]},
      {label:'Omuz A + göğüs',days:[4],ex:[M('dumbbell-shoulder-press'),M('cable-lateral-raise'),A('reverse-pec-deck'),A('incline-dumbbell-press'),A('lean-away-lateral-raise'),A('rope-triceps-pushdown'),A('dumbbell-shrug')]},
      {label:'Sırt B · kalınlık + biceps',days:[5],ex:[M('barbell-row'),M('assisted-pull-up'),A('seated-cable-row'),A('dumbbell-pullover'),A('rear-delt-row'),A('spider-curl'),A('dumbbell-hammer-curl')]},
      {label:'Omuz B + bacak + biceps',days:[0],ex:[M('arnold-press'),A('dumbbell-lateral-raise'),A('cable-reverse-fly'),M('leg-press'),M('dumbbell-rdl'),A('cable-bar-curl'),C('hollow-hold','20 sn')]},
    ],
  },
  v1:{
    weeks:[
      {name:'Hafta 1 · Giriş',main:[2,'12–15'],acc:[2,'12–15']},
      {name:'Hafta 2 · Hacim',main:[3,'10–12'],acc:[2,'12–15']},
      {name:'Hafta 3 · Güç',main:[4,'8–10'],acc:[3,'10–12']},
      {name:'Hafta 4 · Zirve',main:[4,'6–8'],acc:[3,'10–12']},
    ],
    days:[],
  },
};
const row=(e,w,weeks)=>{
  if(e.kind==='core')return {id:e.id,sets:w===0?2:3,reps:e.reps,rest:e.rest};
  const [sets,reps]=weeks[w][e.kind];return {id:e.id,sets,reps,rest:e.kind==='main'?90:60};
};
export const isComeback=p=>Array.isArray(p.weeks);
export const hasPlan=(state,key)=>state.programs.some(p=>isComeback(p)&&p.plan===key);
export const hasComeback=state=>hasPlan(state,'sob');
export function weekIndex(p,date){const a=new Date(`${p.startDate}T12:00:00`),b=new Date(`${date}T12:00:00`);return Math.max(0,Math.min((p.weeks?.length||4)-1,Math.floor((b-a)/864e5/7)));}
const title=(p,w)=>`Dönüş H${w+1} · ${p.label}`;
export function comebackPrograms(uid,today,time='18:00',key='sob'){
  const plan=PLANS[key];
  return plan.days.map(d=>{const p={id:uid(),plan:key,label:d.label,startDate:today,days:d.days,time,notify:true,week:0,weeks:plan.weeks.map((_,w)=>d.ex.map(e=>row(e,w,plan.weeks)))};
    return {...p,name:title(p,0),exercises:structuredClone(p.weeks[0])};});
}
// Yeni planı kurarken eski dönüş programlarını (ve onlara bağlı takvim kayıtlarını) çıkarır.
export function installComebackPlan(state,uid,today,key='sob'){
  const old=new Set(state.programs.filter(p=>isComeback(p)&&p.plan!==key).map(p=>p.id));
  return {...state,programs:[...state.programs.filter(p=>!old.has(p.id)),...comebackPrograms(uid,today,'18:00',key)],
    events:state.events.filter(e=>!old.has(e.programId))};
}
export function syncWeeks(state,date){let changed=false;
  for(const p of state.programs){if(!isComeback(p))continue;const w=weekIndex(p,date);
    if(p.week===w)continue;p.week=w;p.name=title(p,w);p.exercises=structuredClone(p.weeks[w]);changed=true;}
  return changed;}
