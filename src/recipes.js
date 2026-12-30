import {dayTotals} from './nutrition.js';
/* Food quantities use the portions in foods.js (yulaf = 40 g, süt = 1 su bardağı). */
export const SHAKE={
  tag:'shake',name:'Kilo aldıran shake',
  items:[
    {f:'sut',q:1.5,text:'Tam yağlı süt',amount:'1,5 su bardağı (300 ml)'},
    {f:'yulaf',q:1.25,text:'Yulaf ezmesi',amount:'yarım bardaktan biraz fazla (50 g)'},
    {f:'findikezmesi',q:1,text:'Fındık ezmesi (şekersiz)',amount:'1 yemek kaşığı'},
    {f:'commandwhey',q:1,text:'Command Quadro Whey',amount:'1 ölçek'},
    {f:'gainer',q:1,text:'Hardline Progainer',amount:'1 ölçek'},
    {f:'cicibebe',q:1,text:'Cici Bebe',amount:'30 g (paketin altıda biri)'},
  ],
  banana:{f:'muz',q:1},
  steps:['Süt ve yulafı blendera koy, 5 dakika beklet.','30 saniye çek.','Fındık ezmesi, whey, gainer ve Cici Bebe\'yi ekle.','Pürüzsüz olana kadar 30–45 saniye daha çek. Koyu olursa biraz süt ekle.','Öğün arasında ya da antrenmandan sonra iç.'],
};
export const shakeEntries=(portion=1,banana=false)=>[...SHAKE.items,...(banana?[SHAKE.banana]:[])].map(({f,q})=>({f,q:q*portion,m:SHAKE.tag}));
export const shakeTotals=(banana=false)=>dayTotals(shakeEntries(1,banana));
/** Portions already logged today; the whey scoop appears exactly once per full shake. */
export const shakePortions=(entries=[])=>entries.filter(e=>e.m===SHAKE.tag&&e.f==='commandwhey').reduce((s,e)=>s+e.q,0);
