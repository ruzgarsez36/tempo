import {FOODS,FOOD_GROUPS,foodById} from './foods.js';
import {addDays} from './dates.js';
export const ACTIVITY=[['1.2','Hareketsiz (masa başı, antrenman yok)'],['1.375','Hafif aktif (haftada 1–3 antrenman)'],['1.55','Orta aktif (haftada 3–5 antrenman)'],['1.725','Çok aktif (haftada 6–7 antrenman)']];
export const emptyNutrition=()=>({sex:'m',height:'',weight:'',age:'',waist:'',neck:'',hip:'',activity:'1.55',goalWeight:'',rate:'0.5',log:{},checked:{},shake:null,menuShake:true});
const num=v=>{const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:NaN;};
function bmi(kg,cm){const w=num(kg),h=num(cm)/100;return w>0&&h>0?w/(h*h):NaN;}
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
      if(dir==='gain'&&daily>500)notes.push('Yağlanmamak için günlük fazla 500 kcal ile sınırlandı; bu haftada yaklaşık 0,45 kg demek.');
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
const trim=(n,d=2)=>Math.round(n*10**d)/10**d;
export const nf=(n,d=0)=>Number(n).toLocaleString('tr-TR',{maximumFractionDigits:d});
/** Splits "40 g (kuru)" into the number a person edits, its label and a sensible button step. */
export function unitOf(item){
  const unit=entryFood(item).unit,m=/^(\d+|yarım)\s+(.*)$/.exec(unit),base=m?(m[1]==='yarım'?0.5:Number(m[1])):1,label=m?m[2]:unit;
  return {base,label,step:/^(g|ml)\b/.test(label)?10:base>=2?1:/^(adet|dilim|kutu)/.test(label)?1:0.5};
}
export const amountOf=item=>trim(unitOf(item).base*item.q);
/** A copy with a new amount, or null when it is not usable. */
export function withAmount(item,amount){const q=Number(amount)/unitOf(item).base;return Number.isFinite(q)&&q>0&&q<=50?{...item,q}:null;}
/** Reads naturally: "3 adet", "150 g", "2 kase (400 g)". */
export const amountText=item=>entryFood(item).unit.replace(/^yarım/,'0,5').replace(/\d+(?:,\d+)?/g,n=>nf(Number(n.replace(',','.'))*item.q,2)).replace(/^0,5 (?!g\b|ml\b)/,'yarım ');
export const shortName=name=>name.replace(/\s*\(.*?\)/g,'');

/* Menü şablonları: [yiyecek, başlangıç porsiyonu, en fazla]. Kalori hedefine göre porsiyonlar dengeli büyür;
   "ek" listesi ancak ana öğün doyurucu boyuta gelince devreye girer. */
const MEALS={
  kahvalti:[
    {ana:[['yumurta',2,4],['tamekmek',2,4],['beyazpeynir',1,2],['domates',1,1],['salatalik',1,1],['zeytin',1,2]],ek:[['sut',1,1],['bal',1,3]]},
    {ana:[['yulaf',1.5,2.5],['sut',1.5,2],['muz',1,2],['fistikezmesi',1,2]],ek:[['ceviz',1,2],['bal',1,2]]},
    {ana:[['menemen',1,2],['tamekmek',2,4],['beyazpeynir',1,2]],ek:[['zeytin',1,2],['sut',1,1]]},
    {ana:[['yogurt',1,1.5],['yulaf',1,2],['cilek',1,1],['yumurta',1,3]],ek:[['ceviz',1,2],['bal',1,3]]},
  ],
  ogle:[
    {ana:[['tavuk',1.5,2.25],['pilav',1,2],['salata',1,1],['zeytinyagi',0.5,1]],ek:[['ayran',1,1],['tamekmek',1,2]]},
    {ana:[['mercimek',1,1.5],['bulgur',1,2],['yogurt',1,1],['salata',1,1]],ek:[['tavuk',0.5,1],['zeytinyagi',0.5,1]]},
    {ana:[['ton',1,1.5],['makarna',1,2],['salata',1,1],['zeytinyagi',0.5,1]],ek:[['ayran',1,1]]},
    {ana:[['dana',1,1.75],['bulgur',1,2],['havuc',1,1],['ayran',1,1]],ek:[['yogurt',1,1],['tamekmek',1,2]]},
  ],
  aksam:[
    {ana:[['somon',1.25,2],['patates',1,2],['brokoli',1,1],['zeytinyagi',0.5,1]],ek:[['yogurt',1,1],['tamekmek',1,2]]},
    {ana:[['kofte',1,2],['makarna',1,1.5],['salata',1,1],['ayran',1,1]],ek:[['yogurt',1,1],['tamekmek',1,2]]},
    {ana:[['tavuk',1.5,2.25],['tatlipatates',1,2],['salata',1,1],['zeytinyagi',0.5,1]],ek:[['yogurt',1,1],['tamekmek',1,2]]},
    {ana:[['nohut',1,1.5],['pilav',1,1.5],['yogurt',1,1],['salata',1,1]],ek:[['tavuk',0.5,1]]},
  ],
  ara:[
    {ana:[['elma',1,1],['badem',1,3]],ek:[['sut',1,2]]},
    {ana:[['yogurt',1,1],['ceviz',1,2]],ek:[['muz',1,2],['bal',1,2]]},
    {ana:[['muz',1,2],['fistikezmesi',1,2]],ek:[['tamekmek',1,2],['sut',1,1]]},
    {ana:[['lor',1,1.5],['tamekmek',1,2],['salatalik',1,1]],ek:[['ceviz',1,1],['elma',1,1]]},
  ],
};
const SHARE={kahvalti:0.25,ogle:0.30,aksam:0.30,ara:0.15};
export const SLOT_NAME={kahvalti:'Kahvaltı',ogle:'Öğle',aksam:'Akşam',ara:'Ara öğün'};
const portionStep=f=>/^\d+ g\b/.test(f.unit)?0.25:/adet|dilim|tatlı kaşığı/.test(f.unit)?1:0.5;
/** Grows the least-filled item one step at a time until the meal reaches its share of the day. */
function fillMeal({ana,ek},target){
  const items=[...ana.map(([f,base,max])=>({f,base,max,late:0})),...ek.map(([f,base,max])=>({f,base,max,late:1.1}))]
    .map(x=>{const food=foodById(x.f),step=portionStep(food);return {...x,step,kcal:food.kcal,q:x.late?0:Math.max(step,Math.floor(x.base*0.5/step)*step)};});
  let total=items.reduce((n,x)=>n+x.q*x.kcal,0);
  for(;;){
    const next=items.filter(x=>x.q+x.step<=x.max+1e-9&&total+x.step*x.kcal<=target+x.step*x.kcal/2).sort((a,b)=>(a.late+a.q/a.base)-(b.late+b.q/b.base))[0];
    if(!next)break;
    const add=next.q===0?Math.max(next.step,Math.min(0.5,next.max)):next.step;   // no 25 g slivers of chicken
    next.q+=add;total+=add*next.kcal;
  }
  return items.filter(x=>x.q>0).map(({f,q})=>({f,q:trim(q)}));
}
/** Weekly menu. With `shake` (its food items) the snack becomes the shake and the other meals share what is left. */
export function mealPlan(kcal,days=7,shake=null){
  const shakeKcal=shake?dayTotals(shake).kcal:0,useShake=shakeKcal>0&&shakeKcal<kcal*0.45,plan=[];
  for(let d=0;d<days;d++){
    const meals=Object.keys(MEALS).map((slot,i)=>{
      if(slot==='ara'&&useShake)return {slot,name:'Shake',shake:true,items:shake,kcal:Math.round(shakeKcal)};
      const target=useShake?(kcal-shakeKcal)*SHARE[slot]/(1-SHARE.ara):kcal*SHARE[slot],items=fillMeal(MEALS[slot][(d+i)%MEALS[slot].length],target);
      return {slot,name:SLOT_NAME[slot],items,kcal:Math.round(dayTotals(items).kcal)};
    });
    plan.push({day:d,meals,kcal:meals.reduce((s,m)=>s+m.kcal,0)});
  }
  return plan;
}

/* Alışverişte alınan hali: pişmiş yiyecekler çiğ/kuru gramaja, yemekler malzemeye çevrilir. [ürün, bir porsiyondaki miktar] */
const BUY={
  yumurta:[['yumurta',1]],omlet:[['yumurta',2]],menemen:[['yumurta',2],['domates',1],['biber',60]],sut:[['sut',200]],yogurt:[['yogurt',200]],ayran:[['ayran',200]],
  beyazpeynir:[['beyazpeynir',30]],lor:[['lor',100]],tavuk:[['tavuk',135]],dana:[['dana',135]],kofte:[['dana',130]],ton:[['ton',1]],somon:[['somon',125]],
  mercimek:[['mercimek',65]],nohut:[['nohut',70]],pilav:[['pirinc',54]],bulgur:[['bulgur',37]],makarna:[['makarna',78]],yulaf:[['yulaf',40]],tamekmek:[['tamekmek',1]],
  patates:[['patates',165]],tatlipatates:[['tatlipatates',165]],domates:[['domates',1]],salatalik:[['salatalik',1]],salata:[['yesillik',90]],brokoli:[['brokoli',160]],havuc:[['havuc',1]],
  muz:[['muz',1]],elma:[['elma',1]],cilek:[['cilek',150]],hurma:[['hurma',8]],zeytin:[['zeytin',20]],zeytinyagi:[['zeytinyagi',14]],ceviz:[['ceviz',15]],badem:[['badem',12]],
  fistikezmesi:[['fistikezmesi',16]],findikezmesi:[['findikezmesi',20]],tahin:[['tahin',16]],bal:[['bal',7]],commandwhey:[['commandwhey',30]],gainer:[['gainer',40]],whey:[['whey',30]],cicibebe:[['cicibebe',30]],su:[],
};
const GOODS={
  yumurta:['Yumurta','adet','Süt ve yumurta'],sut:['Süt','ml','Süt ve yumurta'],yogurt:['Yoğurt','g','Süt ve yumurta'],ayran:['Ayran','ml','Süt ve yumurta'],beyazpeynir:['Beyaz peynir','g','Süt ve yumurta'],lor:['Lor peyniri','g','Süt ve yumurta'],
  tavuk:['Tavuk göğsü (çiğ)','g','Et ve balık'],dana:['Dana kıyma (çiğ)','g','Et ve balık'],ton:['Ton balığı','kutu','Et ve balık'],somon:['Somon (çiğ)','g','Et ve balık'],
  mercimek:['Mercimek (kuru)','g','Bakliyat ve tahıl'],nohut:['Nohut (kuru)','g','Bakliyat ve tahıl'],pirinc:['Pirinç','g','Bakliyat ve tahıl'],bulgur:['Bulgur','g','Bakliyat ve tahıl'],makarna:['Makarna','g','Bakliyat ve tahıl'],yulaf:['Yulaf ezmesi','g','Bakliyat ve tahıl'],tamekmek:['Tam buğday ekmeği','dilim','Bakliyat ve tahıl'],
  patates:['Patates','g','Sebze ve meyve'],tatlipatates:['Tatlı patates','g','Sebze ve meyve'],domates:['Domates','adet','Sebze ve meyve'],salatalik:['Salatalık','adet','Sebze ve meyve'],biber:['Yeşil biber','g','Sebze ve meyve'],yesillik:['Salata yeşilliği','g','Sebze ve meyve'],brokoli:['Brokoli','g','Sebze ve meyve'],havuc:['Havuç','adet','Sebze ve meyve'],
  muz:['Muz','adet','Sebze ve meyve'],elma:['Elma','adet','Sebze ve meyve'],cilek:['Çilek','g','Sebze ve meyve'],hurma:['Hurma','g','Sebze ve meyve'],
  zeytin:['Zeytin','g','Yağ, kuruyemiş ve diğer'],zeytinyagi:['Zeytinyağı','ml','Yağ, kuruyemiş ve diğer'],ceviz:['Ceviz içi','g','Yağ, kuruyemiş ve diğer'],badem:['Badem','g','Yağ, kuruyemiş ve diğer'],fistikezmesi:['Fıstık ezmesi','g','Yağ, kuruyemiş ve diğer'],findikezmesi:['Fındık ezmesi (şekersiz)','g','Yağ, kuruyemiş ve diğer'],tahin:['Tahin','g','Yağ, kuruyemiş ve diğer'],bal:['Bal','g','Yağ, kuruyemiş ve diğer'],
  commandwhey:['Command Quadro Whey','g','Shake malzemesi'],gainer:['Hardline Progainer','g','Shake malzemesi'],whey:['Protein tozu','g','Shake malzemesi'],cicibebe:['Cici Bebe','g','Shake malzemesi'],
};
const GOOD_GROUPS=['Et ve balık','Süt ve yumurta','Bakliyat ve tahıl','Sebze ve meyve','Yağ, kuruyemiş ve diğer','Shake malzemesi'];
// Milk is sold in half litres, not in 2.9.
function goodsText(n,unit){
  if(unit==='g'||unit==='ml'){const step=unit==='ml'?(n>1000?500:50):n<100?10:50,up=Math.ceil(n/step-1e-9)*step;return up>=1000?`${nf(up/1000,2)} ${unit==='g'?'kg':'litre'}`:`${up} ${unit}`;}
  const up=Math.ceil(n-1e-9);return unit==='dilim'?`${up} dilim (yaklaşık ${nf(Math.ceil(up/16*2)/2,1)} ekmek)`:`${up} ${unit}`;
}
/** [{group, items:[{key,name,amount}]}] with real shop quantities for the whole plan. */
export function shoppingList(plan){
  const goods=new Map(),other=new Map();
  for(const d of plan)for(const m of d.meals)for(const it of m.items){
    const parts=BUY[it.f];
    if(parts){for(const [key,n] of parts)goods.set(key,(goods.get(key)||0)+n*it.q);continue;}
    const key=it.n!==undefined?`x-${it.n}`:it.f,row=other.get(key);
    if(row)row.q+=it.q;else other.set(key,{...it});
  }
  const list=GOOD_GROUPS.map(group=>({group,items:[...goods].filter(([k])=>GOODS[k][2]===group).map(([key,n])=>({key,name:GOODS[key][0],amount:goodsText(n,GOODS[key][1])}))}));
  list.at(-1).items.push(...[...other].map(([key,it])=>({key:it.n!==undefined?slug(key):key,name:entryFood(it).name,amount:amountText(it)})));
  for(const g of list)g.items.sort((a,b)=>a.name.localeCompare(b.name,'tr'));
  return list.filter(g=>g.items.length);
}
/** Lower-cases and strips Turkish accents, so "yogurt" finds "Yoğurt". */
export const fold=v=>String(v??'').toLocaleLowerCase('tr').replace(/[çğıöşüâî]/g,c=>({'ç':'c','ğ':'g','ı':'i','ö':'o','ş':'s','ü':'u','â':'a','î':'i'}[c]));
const slug=v=>fold(v).replace(/[^a-z0-9]+/g,'-').slice(0,40);
/** Foods logged most in the last three weeks, newest amounts first; finished shakes are left out. */
export function frequentFoods(log,today,limit=6){
  const seen=new Map();
  for(let i=0;i<21;i++)for(const e of (log[addDays(today,-i)]||[])){
    if(e.m==='shake')continue;
    const key=e.n!==undefined?`${e.n}|${e.k}|${e.p}`:e.f,row=seen.get(key);
    if(row)row.count++;else{const {m,...item}=e;seen.set(key,{item,count:1,age:i});}
  }
  return [...seen.values()].sort((a,b)=>b.count-a.count||a.age-b.age).slice(0,limit).map(x=>x.item);
}
/** Own food from a package label: values per 100 g/ml plus the amount used. */
export function ownItem({name,grams,kcal,protein}){
  const num=v=>Number(String(v??'').trim().replace(',','.')),n=String(name??'').trim(),g=num(grams),k=num(kcal),p=num(protein);
  if(!n||n.length>40||!(g>0&&g<=2000)||String(kcal??'').trim()===''||!(k>=0&&k<=900)||!(p>=0&&p<=100)||p*4>k*1.15+5)return null;
  return {n,u:'100 g',k,p,c:0,t:0,q:g/100};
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
  const ch=v.checked??{};if(typeof ch!=='object'||Array.isArray(ch)||Object.keys(ch).length>300)fail();
  for(const [k,x] of Object.entries(ch)){if(!/^[a-z0-9-]{1,42}$/.test(k)||x!==true)fail();out.checked[k]=true;}
  if(v.menuShake!==undefined){if(typeof v.menuShake!=='boolean')fail();out.menuShake=v.menuShake;}
  return out;
}
export {FOODS,FOOD_GROUPS,foodById};
