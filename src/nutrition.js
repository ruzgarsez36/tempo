import {FOODS,foodById} from './foods.js';
export const ACTIVITY=[['1.2','Hareketsiz (masa başı, antrenman yok)'],['1.375','Hafif aktif (haftada 1–3 antrenman)'],['1.55','Orta aktif (haftada 3–5 antrenman)'],['1.725','Çok aktif (haftada 6–7 antrenman)']];
export const emptyNutrition=()=>({sex:'m',height:'',weight:'',age:'',waist:'',neck:'',hip:'',activity:'1.55',goalWeight:'',rate:'0.5',log:{},checked:{},shake:null});
const num=v=>{const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:NaN;};
export function bmi(kg,cm){const w=num(kg),h=num(cm)/100;return w>0&&h>0?w/(h*h):NaN;}
/** Estimated body-fat %: US Navy tape method when waist/neck exist, otherwise the BMI/age (Deurenberg) formula. ±4–6 points. */
export function bodyFat(n){
  const h=num(n.height),w=num(n.weight),a=num(n.age),male=n.sex!=='f',waist=num(n.waist),neck=num(n.neck),hip=num(n.hip);
  let v=NaN,method='';
  if(h>0&&waist>0&&neck>0&&waist>neck&&(male||hip>0)){
    v=male?495/(1.0324-0.19077*Math.log10(waist-neck)+0.15456*Math.log10(h))-450:495/(1.29579-0.35004*Math.log10(waist+hip-neck)+0.221*Math.log10(h))-450;method='Metre (ABD Donanması)';
  }else if(h>0&&w>0&&a>0){v=1.2*bmi(w,h)+0.23*a-10.8*(male?1:0)-5.4;method='BKİ ve yaşa göre';}
  if(!Number.isFinite(v))return null;
  v=Math.max(3,Math.min(60,v));
  const cuts=male?[[6,'Çok düşük'],[14,'Atletik'],[18,'Fit'],[25,'Ortalama'],[100,'Yüksek']]:[[14,'Çok düşük'],[21,'Atletik'],[25,'Fit'],[32,'Ortalama'],[100,'Yüksek']];
  return {percent:Math.round(v*10)/10,label:cuts.find(([m])=>v<m)[1],method};
}
export function bmr(n){const w=num(n.weight),h=num(n.height),a=num(n.age);if(!(w>0&&h>0&&a>0))return NaN;return 10*w+6.25*h-5*a+(n.sex==='f'?-161:5);}
export const tdee=n=>bmr(n)*(num(n.activity)||1.2);
/** Daily calorie target for the chosen goal weight, with safety floors. */
export function targets(n){
  const w=num(n.weight),h=num(n.height),a=num(n.age),t=tdee(n);
  if(!Number.isFinite(t))return null;
  const goal=num(n.goalWeight),rate=Math.min(0.75,Math.max(0.1,num(n.rate)||0.5)),male=n.sex!=='f';
  const notes=[];let kcal=t,dir='maintain',weeks=0;
  const goalBmi=bmi(goal>0?goal:w,h);
  if(a<18){notes.push('18 yaş altında kalori açığı veya fazlası önerilmez; bakım kalorisi gösteriliyor. Bir sağlık uzmanıyla konuş.');}
  else if(goal>0&&Math.abs(goal-w)>=0.5){
    if(goalBmi<18.5){notes.push('Hedef kilon sağlıklı aralığın (BKİ 18,5) altında kalıyor. Bakım kalorisi gösteriliyor; hedefi bir uzmanla netleştir.');}
    else{
      dir=goal<w?'lose':'gain';
      const daily=rate*7700/7;
      kcal=dir==='lose'?t-Math.min(daily,t*0.25):t+Math.min(daily,500);
      const floor=male?1500:1200;
      if(kcal<floor){kcal=floor;notes.push(`Güvenlik için günlük alt sınır ${floor} kcal olarak korundu.`);}
      const real=Math.abs(kcal-t)*7/7700;weeks=real>0?Math.ceil(Math.abs(goal-w)/real):0;
    }
  }
  kcal=Math.round(kcal/10)*10;
  const protein=Math.round(w*(dir==='lose'?2:1.8)),fat=Math.round(kcal*0.27/9),carb=Math.max(0,Math.round((kcal-protein*4-fat*9)/4));
  return {kcal,tdee:Math.round(t),dir,weeks,protein,fat,carb,notes};
}
/** Entries are either a listed food {f,q} or a self-contained one {n,u,k,p,c,t,q} (own ingredient / finished shake). */
export const entryFood=e=>e?.n!==undefined?{name:e.n,unit:e.u,kcal:e.k,p:e.p,c:e.c||0,f:e.t||0}:foodById(e?.f);
export const entryMacros=e=>{const f=entryFood(e);if(!f)return {kcal:0,p:0,c:0,f:0};const q=Number(e.q)||0;return {kcal:f.kcal*q,p:f.p*q,c:f.c*q,f:f.f*q};};
export function dayTotals(entries=[]){return entries.reduce((t,e)=>{const m=entryMacros(e);return {kcal:t.kcal+m.kcal,p:t.p+m.p,c:t.c+m.c,f:t.f+m.f};},{kcal:0,p:0,c:0,f:0});}
/* Meal templates: [foodId, portions]. Scaled to the calorie target by `mealPlan`. */
const MEALS={
  kahvalti:[[['yumurta',2],['tamekmek',2],['domates',1],['salatalik',1],['zeytin',1]],[['yulaf',1],['sut',1],['muz',1],['ceviz',1]],[['menemen',1],['tamekmek',2],['beyazpeynir',1]],[['yogurt',1],['yulaf',1],['cilek',1],['bal',1]]],
  ogle:[[['tavuk',1.5],['pilav',1],['salata',1],['zeytinyagi',1]],[['mercimek',1],['bulgur',1],['yogurt',1],['salata',1]],[['ton',1],['makarna',1],['salata',1],['zeytinyagi',1]],[['dana',1],['bulgur',1],['havuc',1],['ayran',1]]],
  aksam:[[['somon',1.2],['patates',1],['brokoli',1],['zeytinyagi',1]],[['tavuk',1.5],['tatlipatates',1],['salata',1],['zeytinyagi',1]],[['nohut',1],['pilav',0.7],['yogurt',1],['salata',1]],[['kuruf',1],['bulgur',0.7],['ayran',1],['salata',1]]],
  ara:[[['elma',1],['badem',1]],[['yogurt',1],['ceviz',1]],[['muz',1],['fistikezmesi',1]],[['lor',1],['salatalik',1],['tamekmek',1]]],
};
const SHARE={kahvalti:0.25,ogle:0.30,aksam:0.30,ara:0.15},SLOT_NAME={kahvalti:'Kahvaltı',ogle:'Öğle',aksam:'Akşam',ara:'Ara öğün'};
const step=f=>/g\)?$|ölçek|kase|bardağı|porsiyon|kaşığı|dilim/.test(f.unit)?0.25:0.5;
export function mealPlan(kcal,days=7){
  const plan=[];
  for(let d=0;d<days;d++){
    const meals=Object.keys(MEALS).map((slot,i)=>{
      const tpl=MEALS[slot][(d+i)%MEALS[slot].length],base=tpl.reduce((s,[id,q])=>s+foodById(id).kcal*q,0),k=Math.max(0.5,Math.min(3,SHARE[slot]*kcal/base));
      const items=tpl.map(([id,q])=>{const f=foodById(id),st=step(f),qty=Math.max(st,Math.round(q*k/st)*st);return {f:id,q:qty};});
      return {slot,name:SLOT_NAME[slot],items,kcal:Math.round(dayTotals(items).kcal)};
    });
    plan.push({day:d,meals,kcal:meals.reduce((s,m)=>s+m.kcal,0)});
  }
  return plan;
}
export function shoppingList(plan){
  const totals={};
  for(const d of plan)for(const m of d.meals)for(const it of m.items)totals[it.f]=(totals[it.f]||0)+it.q;
  const byGroup={};
  for(const [id,q] of Object.entries(totals)){const f=foodById(id);(byGroup[f.group]||=[]).push({f:id,name:f.name,unit:f.unit,q:Math.round(q*4)/4});}
  for(const g of Object.values(byGroup))g.sort((a,b)=>a.name.localeCompare(b.name,'tr'));
  return byGroup;
}
function cleanEntry(e){
  const q=Number(e?.q);if(!(q>0&&q<=50))return null;
  const tag=e.m&&/^[a-z]{1,10}$/.test(e.m)?{m:e.m}:{};
  if(e.n===undefined)return foodById(e.f)?{f:e.f,q,...tag}:null;
  if(typeof e.n!=='string'||!e.n.trim()||e.n.length>60||typeof e.u!=='string'||!e.u||e.u.length>40)return null;
  const out={n:e.n,u:e.u};
  for(const [k,max] of [['k',50000],['p',5000],['c',10000],['t',5000]]){const x=Number(e[k]??0);if(!Number.isFinite(x)||x<0||x>max)return null;out[k]=x;}
  return {...out,q,...tag};
}
export function validateNutrition(v){
  if(v===undefined)return emptyNutrition();
  const fail=()=>{throw new Error('Beslenme kaydı geçersiz.');};
  if(v===null||typeof v!=='object'||Array.isArray(v))fail();
  const out=emptyNutrition();
  const optNum=(k,min,max)=>{const x=v[k];if(x===''||x===undefined){out[k]='';return;}const n=Number(x);if(!Number.isFinite(n)||n<min||n>max)fail();out[k]=String(x);};
  optNum('height',100,250);optNum('weight',30,350);optNum('age',10,100);optNum('waist',30,250);optNum('neck',15,80);optNum('hip',40,250);optNum('goalWeight',30,350);
  if(v.sex!==undefined&&!['m','f'].includes(v.sex))fail();out.sex=v.sex||'m';
  if(v.activity!==undefined&&!ACTIVITY.some(([a])=>a===String(v.activity)))fail();out.activity=String(v.activity||'1.55');
  if(v.rate!==undefined){const r=Number(v.rate);if(!(r>=0.1&&r<=0.75))fail();out.rate=String(v.rate);}
  const log=v.log??{};if(typeof log!=='object'||Array.isArray(log)||Object.keys(log).length>4000)fail();
  for(const [day,list] of Object.entries(log)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Array.isArray(list)||list.length>200)fail();
    out.log[day]=list.map(e=>cleanEntry(e)||fail());
  }
  if(v.shake!==undefined&&v.shake!==null){if(!Array.isArray(v.shake)||v.shake.length>30)fail();out.shake=v.shake.map(e=>cleanEntry(e)||fail());}
  const ch=v.checked??{};if(typeof ch!=='object'||Array.isArray(ch)||Object.keys(ch).length>200)fail();
  for(const [k,x] of Object.entries(ch)){if(!foodById(k)||x!==true)fail();out.checked[k]=true;}
  return out;
}
export {FOODS,foodById};
