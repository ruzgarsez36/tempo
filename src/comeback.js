// Dönüş planı: hafta ilerledikçe reçete kendiliğinden değişir (syncWeeks). Kayıtlar ve geçmiş korunur.
import {addDays,daysBetween} from './dates.js';
const M=id=>({id,kind:'main'});          // ana hareket
const A=id=>({id,kind:'acc'});           // odak kası için yardımcı (omuz, kol)
const S=id=>({id,kind:'sup'});           // zaten çok çalışan kas için destek (sırt)
const C=(id,reps)=>({id,kind:'core',reps});
/* Haftalık set sayısı sırtta 24'ü geçmez; 4. haftadan sonra artış setle değil ağırlıkla gelir.
   Eski sürümde son hafta sırta 36 set düşüyordu. */
export const PLANS={
  sob:{
    title:'Sırt, omuz, biceps dönüşü',
    weeks:[
      {name:'Giriş',tip:'Hafif başla, forma alış.',main:[2,'12–15',90],acc:[2,'12–15'],sup:[2,'12–15']},
      {name:'Hacim',tip:'Set sayısı artıyor, ağırlığı zorlamadan yükselt.',main:[3,'10–12',90],acc:[3,'12–15'],sup:[2,'12–15']},
      {name:'Yüksek hacim',tip:'En çok set yaptığın hafta. Uykuna ve yemeğine dikkat et.',main:[4,'10–12',90],acc:[3,'12–15'],sup:[2,'12–15']},
      {name:'Güç',tip:'Tekrar düşüyor, ağırlık artıyor.',main:[4,'8–10',120],acc:[3,'10–12'],sup:[2,'10–12']},
      {name:'Zirve',tip:'Ağır hafta. Setler arasında tam dinlen.',main:[4,'6–8',150],acc:[3,'10–12'],sup:[2,'10–12']},
      {name:'Son zirve',tip:'Geçen haftanın ağırlıklarını geçmeye çalış.',main:[4,'6–8',150],acc:[3,'8–10'],sup:[2,'8–10']},
    ],
    days:[
      {label:'Sırt A: genişlik + biceps',days:[2],ex:[M('lat-pulldown'),M('chest-supported-row'),S('single-arm-cable-row'),S('straight-arm-pulldown'),A('face-pull'),A('ez-bar-curl'),A('incline-dumbbell-curl')]},
      {label:'Omuz A + göğüs',days:[4],ex:[M('dumbbell-shoulder-press'),M('cable-lateral-raise'),A('reverse-pec-deck'),A('incline-dumbbell-press'),A('lean-away-lateral-raise'),A('rope-triceps-pushdown'),S('dumbbell-shrug')]},
      {label:'Sırt B: kalınlık + biceps',days:[5],ex:[M('barbell-row'),M('assisted-pull-up'),S('seated-cable-row'),S('dumbbell-pullover'),A('rear-delt-row'),A('spider-curl'),A('dumbbell-hammer-curl')]},
      {label:'Omuz B + bacak + biceps',days:[0],ex:[M('arnold-press'),A('dumbbell-lateral-raise'),A('cable-reverse-fly'),M('leg-press'),M('dumbbell-rdl'),A('cable-bar-curl'),C('hollow-hold','20 sn')]},
    ],
  },
};
const PLAN_REV=2;
const row=(e,w,weeks)=>{
  if(e.kind==='core')return {id:e.id,sets:w===0?2:3,reps:e.reps,rest:45};
  const [sets,reps,rest=60]=weeks[w][e.kind];return {id:e.id,sets,reps,rest};
};
const recipe=(plan,day)=>plan.weeks.map((_,w)=>day.ex.map(e=>row(e,w,plan.weeks)));
export const isComeback=p=>Array.isArray(p.weeks);
export const hasPlan=(state,key)=>state.programs.some(p=>isComeback(p)&&p.plan===key);
export const hasComeback=state=>hasPlan(state,'sob');
const elapsedWeeks=(p,date)=>p.startDate?Math.floor(daysBetween(p.startDate,date)/7)-(p.hold||0):p.week||0;
export const weekIndex=(p,date)=>Math.max(0,Math.min((p.weeks?.length||6)-1,elapsedWeeks(p,date)));
export function comebackPrograms(uid,today,time='18:00',key='sob'){
  const plan=PLANS[key];
  return plan.days.map(d=>{const weeks=recipe(plan,d);
    return {id:uid(),plan:key,rev:PLAN_REV,name:d.label,label:d.label,startDate:today,days:d.days,time,notify:true,week:0,weeks,exercises:structuredClone(weeks[0])};});
}
/** Yeni planı kurarken eski dönüş programlarını (ve onlara bağlı takvim kayıtlarını) çıkarır. */
export function installComebackPlan(state,uid,today,key='sob'){
  const old=new Set(state.programs.filter(p=>isComeback(p)&&p.plan!==key).map(p=>p.id));
  return {...state,programs:[...state.programs.filter(p=>!old.has(p.id)),...comebackPrograms(uid,today,'18:00',key)],
    events:state.events.filter(e=>!old.has(e.programId))};
}
export function syncWeeks(state,date){let changed=false;
  for(const p of state.programs){if(!isComeback(p))continue;const w=weekIndex(p,date);
    if(p.week===w)continue;p.week=w;p.exercises=structuredClone(p.weeks[w]);changed=true;}
  return changed;}
/** Plan özeti; plan yoksa null. */
export function planInfo(state,date){
  const programs=state.programs.filter(isComeback);if(!programs.length)return null;
  const p=programs[0],plan=PLANS[p.plan],week=weekIndex(p,date),total=p.weeks.length,info=plan?.weeks[week];
  return {title:plan?.title||'Haftalık plan',programs,week,total,name:info?.name||'',tip:info?.tip||'',cycle:p.cycle||1,
    finished:elapsedWeeks(p,date)>=total,weekStart:addDays(p.startDate||date,(week+(p.hold||0))*7)};
}
const eachPlan=(state,fn)=>({...state,programs:state.programs.map(p=>isComeback(p)?fn(p):p)});
/** Planı birkaç hafta geri alır; sonraki haftalar oradan ilerler (antrenmanlar kaçtıysa ya da hafta ağır geldiyse). */
export const stepBack=(state,date,weeks=1)=>{const next=eachPlan(state,p=>({...p,hold:(p.hold||0)+Math.min(weeks,weekIndex(p,date))}));syncWeeks(next,date);return next;};
/** Plan bitince 1. haftadan yeniden başlatır; hafif ilk hafta aynı zamanda dinlenme haftasıdır. */
export const restartPlan=(state,date)=>eachPlan(state,p=>({...p,startDate:date,hold:0,week:0,cycle:(p.cycle||1)+1,exercises:structuredClone(p.weeks[0])}));
/** Düzenlenen dönüş programını kaydeder: hareket ekleme, çıkarma ve sıralama kalan bütün haftalara, set/tekrar değişikliği yalnızca bu haftaya işler. */
export function editComeback(program,{exercises,...rest},date){
  const now=weekIndex(program,date);
  const weeks=program.weeks.map((week,w)=>w<now?week:w===now?structuredClone(exercises):exercises.map(e=>structuredClone(week.find(x=>x.id===e.id)||e)));
  return {...program,...rest,label:rest.name??program.label,weeks,week:now,exercises:structuredClone(exercises)};
}
/** Eski kurulumlar: adlardan hafta etiketini çıkarır, henüz gelmemiş haftaları güncel reçeteye geçirir. */
export function upgradePlan(state,date){let changed=false;
  for(const p of state.programs){
    if(!isComeback(p)||p.rev===PLAN_REV)continue;
    const plan=PLANS[p.plan],day=plan?.days.find(d=>d.ex.length===p.exercises.length&&d.ex.every((e,i)=>e.id===p.exercises[i].id));
    if(day){const fresh=recipe(plan,day),now=weekIndex(p,date);if(fresh.length===p.weeks.length)p.weeks=p.weeks.map((w,i)=>i>now?fresh[i]:w);p.label=day.label;}
    if(p.label)p.name=p.label;p.rev=PLAN_REV;changed=true;
  }
  return changed;
}
