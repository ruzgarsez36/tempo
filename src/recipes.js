import {dayTotals,entryFood,unitOf,amountOf,withAmount,ownItem,shortName} from './nutrition.js';
export {unitOf,amountOf,withAmount,ownItem};
/* The original recipe. Quantities use the portions in foods.js (yulaf = 40 g, süt = 1 su bardağı). */
export const SHAKE_TAG='shake',SHAKE_NAME='Kilo aldıran shake';
export const SHAKE_DEFAULT=[{f:'sut',q:1.5},{f:'yulaf',q:1.25},{f:'findikezmesi',q:1},{f:'commandwhey',q:1},{f:'gainer',q:1},{f:'cicibebe',q:1}];
export const QUICK_ADD=['muz','bal','hurma','yogurt','fistikezmesi','tahin'];
const LIQUIDS=['sut','su','ayran','kahve'];
const round=(n,d=2)=>Math.round(n*10**d)/10**d;
export const shakeItems=n=>n.shake??SHAKE_DEFAULT.map(x=>({...x}));
export function addItem(items,item){
  const same=items.findIndex(x=>item.f!==undefined?x.f===item.f:x.n===item.n&&x.k===item.k&&x.p===item.p);
  if(same<0)return [...items,item];
  return items.map((x,i)=>i===same?{...x,q:Math.min(50,x.q+item.q)}:x);
}
/** One log line holding a snapshot, so later recipe edits never change past days. */
export function shakeEntry(items,portion=1){const t=dayTotals(items);return {n:SHAKE_NAME,u:'1 shake',k:round(t.kcal,1),p:round(t.p,1),c:round(t.c,1),t:round(t.f,1),q:portion,m:SHAKE_TAG};}
/** Portions logged in a day (the first version logged each ingredient; its whey line marks one shake). */
export const shakePortions=(entries=[])=>entries.filter(e=>e.m===SHAKE_TAG&&(e.n!==undefined||e.f==='commandwhey')).reduce((s,e)=>s+e.q,0);
export function shakeSteps(items){
  const name=i=>shortName(entryFood(i).name),liquid=items.filter(i=>LIQUIDS.includes(i.f)),oats=items.filter(i=>i.f==='yulaf'),rest=items.filter(i=>!liquid.includes(i)&&!oats.includes(i));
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
