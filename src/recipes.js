import {dayTotals,entryFood} from './nutrition.js';
/* The original recipe. Quantities use the portions in foods.js (yulaf = 40 g, süt = 1 su bardağı). */
export const SHAKE_TAG='shake',SHAKE_NAME='Kilo aldıran shake';
export const SHAKE_DEFAULT=[{f:'sut',q:1.5},{f:'yulaf',q:1.25},{f:'findikezmesi',q:1},{f:'commandwhey',q:1},{f:'gainer',q:1},{f:'cicibebe',q:1}];
export const QUICK_ADD=['muz','bal','hurma','yogurt','fistikezmesi','tahin'];
const LIQUIDS=['sut','su','ayran','kahve'];
const round=(n,d=2)=>Math.round(n*10**d)/10**d;
export const shakeItems=n=>n.shake??SHAKE_DEFAULT.map(x=>({...x}));
/** Splits "40 g (kuru)" into the number the user edits and its label. */
export function unitOf(item){
  const m=/^(\d+|yarım)\s+(.*)$/.exec(entryFood(item).unit),base=m?(m[1]==='yarım'?0.5:Number(m[1])):1,label=m?m[2]:entryFood(item).unit;
  return {base,label,step:/^(g|ml)\b/.test(label)?10:base>=2?1:0.5};
}
export const amountOf=item=>round(unitOf(item).base*item.q);
/** Returns a copy with a new amount, or null when it is not usable. */
export function withAmount(item,amount){const q=Number(amount)/unitOf(item).base;return Number.isFinite(q)&&q>0&&q<=50?{...item,q}:null;}
export function addItem(items,item){
  const same=items.findIndex(x=>item.f!==undefined?x.f===item.f:x.n===item.n&&x.k===item.k&&x.p===item.p);
  if(same<0)return [...items,item];
  return items.map((x,i)=>i===same?{...x,q:Math.min(50,x.q+item.q)}:x);
}
/** Own ingredient from a package label: values per 100 g/ml plus the amount used. */
export function ownItem({name,grams,kcal,protein}){
  const num=v=>Number(String(v??'').trim().replace(',','.')),n=String(name??'').trim(),g=num(grams),k=num(kcal),p=num(protein);
  if(!n||n.length>40||!(g>0&&g<=2000)||String(kcal??'').trim()===''||!(k>=0&&k<=900)||!(p>=0&&p<=100)||p*4>k*1.15+5)return null;
  return {n,u:'100 g',k,p,c:0,t:0,q:g/100};
}
/** One log line holding a snapshot, so later recipe edits never change past days. */
export function shakeEntry(items,portion=1){const t=dayTotals(items);return {n:SHAKE_NAME,u:'1 shake',k:round(t.kcal,1),p:round(t.p,1),c:round(t.c,1),t:round(t.f,1),q:portion,m:SHAKE_TAG};}
/** Portions logged in a day (the first version logged each ingredient; its whey line marks one shake). */
export const shakePortions=(entries=[])=>entries.filter(e=>e.m===SHAKE_TAG&&(e.n!==undefined||e.f==='commandwhey')).reduce((s,e)=>s+e.q,0);
export function shakeSteps(items){
  const name=i=>entryFood(i).name.replace(/\s*\(.*\)/,''),liquid=items.filter(i=>LIQUIDS.includes(i.f)),oats=items.filter(i=>i.f==='yulaf'),rest=items.filter(i=>!liquid.includes(i)&&!oats.includes(i));
  const out=[];
  if(liquid.length)out.push(`Blendera koy: ${[...liquid,...oats].map(name).join(', ')}.${oats.length?' 5 dakika beklet, sonra 30 saniye çek.':''}`);
  else if(oats.length)rest.unshift(...oats);
  if(rest.length)out.push(`Ekle: ${rest.map(name).join(', ')}.`);
  out.push('Pürüzsüz olana kadar 30–45 saniye çek. Koyu olursa biraz sıvı ekle.','Öğün arasında ya da antrenmandan sonra iç.');
  return out;
}
export function shakeNotes(items){
  const t=dayTotals(items),out=[];
  if(items.length&&!items.some(i=>LIQUIDS.includes(i.f)||i.f==='yogurt'))out.push('Sıvı yok: süt veya su eklemezsen blender zorlanır.');
  if(t.kcal>1200||t.p>70)out.push('Tek seferde ağır gelebilir. İkiye bölüp gün içinde iç.');
  return out;
}
