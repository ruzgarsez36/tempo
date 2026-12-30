// Weekly plan suggestions from goal, experience, equipment, days and time.
import {exercises} from './exercises.js';
import {estimateMinutes,LEVEL_TEXT} from './training.js';

export const goals = ['Düzen kazanmak','Güçlenmek','Kas geliştirmek','Kondisyon artırmak','Kilo kontrolü'];
export const equipmentOptions = {gym:'Spor salonu',home:'Dambıl + direnç bandı',bodyweight:'Ekipmansız'};
const schedules = {2:[1,4],3:[1,3,5],4:[1,2,4,6],5:[1,2,3,5,6]};
const levels = {'Başlangıç':0,'Orta':1,'İleri':2};
// First entry = first choice. "gym" lists are used in a gym, "other" lists at home or without equipment,
// "strong" lists (free weights first) for a strength goal once the basics are learned.
const candidates = {
  squat:{gym:['leg-press','goblet-squat','smith-squat','back-squat'],strong:['back-squat','smith-squat','leg-press'],other:['goblet-squat','bodyweight-squat','box-squat']},
  squatB:{gym:['leg-extension','hack-squat','split-squat','dumbbell-walking-lunge'],strong:['hack-squat','leg-extension','bulgarian-split-squat'],other:['split-squat','reverse-lunge','box-squat','bodyweight-squat']},
  push:{gym:['machine-chest-press','dumbbell-bench-press','barbell-bench-press','dumbbell-floor-press'],strong:['barbell-bench-press','dumbbell-bench-press'],other:['dumbbell-floor-press','push-up','incline-push-up','kneeling-push-up']},
  pushB:{gym:['incline-machine-chest-press','incline-dumbbell-press','pec-deck'],strong:['incline-barbell-press','incline-dumbbell-press'],other:['band-chest-press','kneeling-push-up','incline-push-up']},
  pull:{gym:['lat-pulldown','assisted-pull-up','neutral-lat-pulldown'],strong:['pull-up','assisted-pull-up','lat-pulldown'],other:['single-arm-dumbbell-row','band-pulldown','band-row','prone-w-raise']},
  pullB:{gym:['seated-cable-row','machine-row','single-arm-dumbbell-row'],strong:['barbell-row','underhand-barbell-row','seated-cable-row'],other:['band-row','band-pulldown','prone-w-raise']},
  hinge:{gym:['machine-hip-thrust','dumbbell-rdl','barbell-rdl','glute-bridge'],strong:['conventional-deadlift','barbell-rdl','hip-thrust','dumbbell-rdl'],other:['dumbbell-rdl','glute-bridge','frog-pump']},
  hingeB:{gym:['seated-leg-curl','lying-leg-curl','standing-leg-curl'],other:['glute-bridge','quadruped-hip-extension']},
  shoulder:{gym:['machine-shoulder-press','dumbbell-lateral-raise','dumbbell-shoulder-press'],strong:['standing-barbell-overhead-press','dumbbell-shoulder-press'],other:['dumbbell-lateral-raise','band-pull-apart','wall-slide','scapular-push-up']},
  shoulderB:{gym:['reverse-pec-deck','face-pull'],other:['band-pull-apart','band-external-rotation','reverse-fly']},
  biceps:{gym:['dumbbell-curl','cable-curl','preacher-curl','hammer-curl'],other:['dumbbell-curl','band-curl','hammer-curl']},
  triceps:{gym:['triceps-pushdown','rope-triceps-pushdown','machine-triceps-extension'],other:['triceps-kickback','overhead-triceps-extension','wall-push-up']},
  calf:{gym:['seated-calf-raise','dumbbell-calf-raise','smith-calf-raise'],other:['dumbbell-calf-raise','standing-calf-raise']},
  core:{gym:['dead-bug','bird-dog','knee-plank'],other:['dead-bug','bird-dog','knee-plank']},
  coreB:{gym:['pallof-press','heel-taps','knee-side-plank'],other:['band-pallof-press','knee-side-plank','heel-taps']},
  cardio:{gym:['stationary-bike','elliptical','outdoor-walk'],other:['outdoor-walk','march-in-place']},
  cardioB:{gym:['elliptical','stationary-bike','outdoor-walk'],other:['march-in-place','outdoor-walk']},
};
const isolation=/curl|raise|fly|pec-deck|pushdown|kickback|extension|face-pull|pull-apart|slide|rotation|pump/;
const index = new Map(exercises.map(e=>[e.id,e]));
export function recommendPlan(profile,variant=0){
  if(!profile || ![profile.age,profile.height,profile.weight].every(v=>Number(v)>0)) throw new Error('Önce yaş, boy ve kilonu kaydet.');
  const age=Number(profile.age),height=Number(profile.height),weight=Number(profile.weight);
  if(age<18||age>100||height<100||height>250||weight<30||weight>350) throw new Error('Profil ölçülerini kontrol et.');
  const chosen=Array.isArray(profile.trainingDays)&&profile.trainingDays.length>=2&&profile.trainingDays.length<=5?[...new Set(profile.trainingDays)].sort((a,b)=>(a+6)%7-(b+6)%7):null;
  const count=chosen?.length??Number(profile.daysPerWeek??3),minutes=Number(profile.sessionMinutes??45),equipment=profile.equipment??'gym';
  if(!schedules[count]||![30,45,60].includes(minutes)||!equipmentOptions[equipment]||!(profile.experience in levels)||!goals.includes(profile.goal)||!['Hafif','Orta','Yoğun'].includes(profile.intensity)) throw new Error('Program tercihlerini kontrol et.');
  const novice=profile.experience==='Başlangıç', gentle=profile.intensity==='Hafif'||(novice&&age>=65);
  const conditioning=['Kondisyon artırmak','Kilo kontrolü'].includes(profile.goal);
  const strength=profile.goal==='Güçlenmek',hypertrophy=profile.goal==='Kas geliştirmek';
  const allowed=equipment==='gym'?null:new Set(equipment==='home'?['Dambıl','Bant','Vücut ağırlığı']:['Vücut ağırlığı']);
  function choose(slot,used,off=0){
    const lists=candidates[slot],eligible=(equipment!=='gym'?lists.other:strength&&!novice&&lists.strong||lists.gym).map(id=>index.get(id)).filter(e=>e&&!used.has(e.id)&&levels[e.level]<=levels[profile.experience]&&(!allowed||allowed.has(e.equipment)));
    const item=eligible[((Number(variant)||0)+off)%Math.max(1,eligible.length)];
    if(!item)return null;used.add(item.id);return item;
  }
  const baseSets=gentle?1:novice||minutes===30?2:hypertrophy&&profile.intensity==='Yoğun'&&minutes===60?4:3;
  const baseReps=strength&&!novice?'6–8':conditioning?'10–15':'8–12';
  const baseRest=strength?120:hypertrophy?90:60;
  const fullA=['squat','push','pull','hinge','core','shoulder','biceps','triceps'];
  const fullB=['squatB','pushB','pullB','hingeB','coreB','shoulderB','triceps','calf'];
  const upper=['push','pull','shoulder','pullB','triceps','biceps','pushB','shoulderB'];
  const lower=['squat','hinge','squatB','hingeB','calf','coreB','core'];
  const split=count>=4&&!conditioning;
  const strengthSlots=count===5?[0,2,4]:count===4?[0,2]:[0,1,2];
  const seen={};let strengthN=0;
  const days=chosen||schedules[count],backToBack=days.some((d,i)=>(days[(i+1)%days.length]-d+7)%7===1);
  const workouts=days.map((day,i)=>{
    const cardioDay=split?i===4:count>=4?!strengthSlots.includes(i):conditioning&&count===3&&i===1;
    const kind=cardioDay?'cardio':split?(strengthN%2===0?'upper':'lower'):(strengthN%2===0?'A':'B');
    if(!cardioDay)strengthN++;
    const off=seen[kind]=(seen[kind]??-1)+1;
    const slots=cardioDay?[off%2?'cardioB':'cardio','core','coreB']:split?(kind==='upper'?upper:lower):(kind==='A'?fullA:fullB);
    const used=new Set(),items=[],finisher=conditioning&&!cardioDay&&minutes>=45?choose('cardio',used,off):null;
    const cardio=e=>({id:e.id,sets:1,reps:finisher?(gentle?'5 dk':'10 dk'):`${gentle?10:novice?15:minutes===30?15:25} dk`,rest:0}),extra=finisher?[cardio(finisher)]:[];
    for(const slot of slots){
      const e=choose(slot,used,off);if(!e)continue;
      const core=e.group==='Karın',timed=e.id.includes('plank'),small=isolation.test(e.id);
      const item=e.group==='Kardiyo'?cardio(e):{id:e.id,sets:core?2:baseSets,reps:timed?'15–25 sn':core?'8–10 / taraf':small?'10–15':baseReps,rest:core?45:small?Math.min(60,baseRest):baseRest};
      if(items.length>=3&&estimateMinutes([...items,item,...extra])>minutes)break;      // the chosen session length decides how many moves fit
      items.push(item);
    }
    items.push(...extra);
    return {name:cardioDay||split?(cardioDay?'Kardiyo + karın':kind==='upper'?'Üst vücut':'Alt vücut')+(off>0?` ${off+1}`:''):`Tam vücut ${'ABC'[strengthN-1]}`,days:[day],time:'18:00',notify:true,exercises:items,estimatedMinutes:estimateMinutes(items)};
  });
  const notes=['Her sette, bitirdiğinde 2–3 tekrar daha yapabilecek gücün kalsın.'];
  if(novice)notes.push('Yeni başladığın için set sayısı düşük tutuldu. 6–8 hafta sonra deneyimini “Orta” yapıp yeni plan isteyebilirsin.');
  if(novice&&age>=65)notes.push('65 yaş üstünde başlarken önce doktoruna danış.');
  if(!split&&backToBack)notes.push('Tam vücut antrenmanları arasında bir gün boşluk bırakırsan daha iyi toparlanırsın.');
  if(equipment==='bodyweight')notes.push('Ekipmansız çalışırken sırtını yeterince zorlamak zor. Bir direnç bandı büyük fark yaratır.');
  notes.push('Ağrı hissedersen dur. Bir sakatlığın ya da rahatsızlığın varsa önce doktoruna sor.');
  const style=split?'üst ve alt vücut ayrı günlerde':conditioning?'ağırlık ve kardiyo birlikte':'her antrenmanda tüm vücut';
  return {title:`${profile.goal}, haftada ${count} gün`,workouts,notes,summary:`${profile.goal} hedefin için haftada ${count} gün, ${style}. ${equipmentOptions[equipment]}, ${LEVEL_TEXT[profile.experience]}.`};
}
