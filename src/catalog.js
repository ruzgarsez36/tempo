// Finding exercises: muscle groups, their parts, everyday words and the most common moves first. Pure functions.
import {exercises} from './exercises.js';
import {fold} from './nutrition.js';
export const GROUPS=['Göğüs','Sırt','Omuz','Kol','Bacak','Kalça','Karın','Kardiyo'];
/** Parts people look for by name. The first rule that matches an exercise id decides. */
const PARTS={
  Kol:[['Ön kol',/wrist|pinch|reverse-curl/],['Triceps',/triceps|skullcrusher|dip|close-grip|pushdown|kickback|overhead-cable-extension/],['Biceps',/./]],
  Omuz:[['Trapez',/shrug|upright-row/],['Arka omuz',/reverse|rear|face-pull|pull-apart|y-raise|external-rotation/],['Yan omuz',/lateral-raise/],['Ön omuz',/./]],
  Bacak:[['Baldır',/calf|tibialis|ankle/],['Arka bacak',/leg-curl|hamstring/],['İç bacak',/adduction|sumo|wide-stance|lateral-lunge/],['Ön bacak',/./]],
  'Sırt':[['Bel',/back-extension|rack-pull|cat-cow|thoracic/],['Kanat',/pulldown|pull-up|chin-up|pullover/],['Orta sırt',/./]],
  'Göğüs':[['Üst göğüs',/incline|low-cable/],['Açış',/fly|pec-deck/],['İtiş',/./]],
};
export const partsOf=group=>(PARTS[group]||[]).map(([name])=>name).reverse();
export const partOf=e=>(PARTS[e.group]||[]).find(([,rule])=>rule.test(e.id))?.[0]||'';
/** Most common moves per group, first choice first. */
export const POPULAR={
  'Göğüs':['dumbbell-bench-press','barbell-bench-press','machine-chest-press','incline-dumbbell-press','pec-deck','push-up','dumbbell-fly','high-cable-fly','incline-barbell-press','smith-chest-press'],
  'Sırt':['lat-pulldown','seated-cable-row','single-arm-dumbbell-row','barbell-row','pull-up','assisted-pull-up','machine-row','straight-arm-pulldown','t-bar-row','back-extension'],
  Omuz:['dumbbell-shoulder-press','machine-shoulder-press','dumbbell-lateral-raise','cable-lateral-raise','face-pull','reverse-pec-deck','arnold-press','reverse-fly','dumbbell-front-raise','dumbbell-shrug'],
  Kol:['dumbbell-curl','hammer-curl','barbell-curl','cable-curl','preacher-curl','triceps-pushdown','rope-triceps-pushdown','overhead-triceps-extension','ez-bar-skullcrusher','parallel-bar-dip'],
  Bacak:['leg-press','back-squat','goblet-squat','leg-extension','lying-leg-curl','seated-leg-curl','dumbbell-walking-lunge','bulgarian-split-squat','seated-calf-raise','standing-calf-raise'],
  'Kalça':['hip-thrust','machine-hip-thrust','dumbbell-rdl','barbell-rdl','conventional-deadlift','glute-bridge','hip-abduction-machine','cable-kickback'],
  'Karın':['plank','crunch','hanging-knee-raise','cable-crunch','reverse-crunch','bicycle-crunch','dead-bug','side-plank','pallof-press','ab-wheel'],
  Kardiyo:['treadmill-walk','stationary-bike','elliptical','incline-treadmill-walk','rowing-machine','stair-climber','jump-rope','outdoor-walk'],
};
const rank=new Map(Object.values(POPULAR).flatMap(ids=>ids.map((id,i)=>[id,i])));
/** Words people type that are not in the exercise names. */
const WORDS=[[/curl/,'Kol','pazu pazi on kol'],[/triceps|skullcrusher|dip|close-grip|pushdown|kickback|cable-extension/,'Kol','arka kol'],[/crunch/,'','mekik'],[/calf/,'','baldir'],[/pulldown|pull-up|chin-up|row/,'Sırt','kanat lat'],
  [/pull-up|chin-up/,'','barfiks'],[/shrug|upright/,'','trapez'],[/thrust|glute|bridge|kickback/,'Kalça','popo'],[/treadmill|walk/,'Kardiyo','kosu yuruyus bandi'],[/bike/,'','bisiklet'],[/leg-curl|rdl|deadlift/,'','arka bacak hamstring'],
  [/squat|leg-extension|leg-press|lunge/,'','on bacak quadriceps'],[/deadlift/,'','olu kaldiris'],[/bench-press|chest-press/,'','gogus itis bench'],[/push-up/,'','sinav'],[/rowing/,'','kurek'],[/jump-rope/,'','ip atlama'],[/plank/,'','plank']];
const plain=v=>fold(v).replace(/triseps/g,'triceps').replace(/biseps|bisep\b/g,'biceps').replace(/trisep\b/g,'triceps').replace(/dambil/g,'dumbbell dambil');
const index=new Map(exercises.map(e=>[e.id,plain(`${e.name} ${e.group} ${partOf(e)} ${e.equipment} ${WORDS.filter(([rule,group])=>rule.test(e.id)&&(!group||group===e.group)).map(w=>w[2]).join(' ')}`)]));
/** Exercises that fit, the most common ones first. Every typed word has to match. */
export function findMoves({q='',group='',part='',equipment='',level=''}={},keep=()=>true){
  const words=fold(q).replace(/triseps/g,'triceps').replace(/biseps/g,'biceps').split(/\s+/).filter(Boolean);
  return exercises.filter(e=>(!group||e.group===group)&&(!part||partOf(e)===part)&&(!equipment||e.equipment===equipment)&&(!level||e.level===level)&&words.every(w=>index.get(e.id).includes(w))&&keep(e))
    .sort((a,b)=>(rank.get(a.id)??99)-(rank.get(b.id)??99)||a.name.localeCompare(b.name,'tr'));
}
/** A short mixed list to start from: the first few moves of every group. */
export const popularMoves=(each=3)=>GROUPS.flatMap(g=>POPULAR[g].slice(0,each)).map(id=>exercises.find(e=>e.id===id));
/** "Göğüs ve kol": a name for a program made of these exercises. */
export function programName(ids,taken=[]){
  const count=new Map();for(const id of ids){const g=exercises.find(e=>e.id===id)?.group;if(g)count.set(g,(count.get(g)||0)+1);}
  const groups=[...count].sort((a,b)=>b[1]-a[1]).map(([g])=>g),low=g=>g.toLocaleLowerCase('tr');
  const base=!groups.length?'Antrenman':groups.length===1?groups[0]:groups.length===2?`${groups[0]} ve ${low(groups[1])}`:groups.length===3?`${groups[0]}, ${low(groups[1])} ve ${low(groups[2])}`:'Tüm vücut';
  let name=base;for(let n=2;taken.includes(name);n++)name=`${base} ${n}`;
  return name;
}
