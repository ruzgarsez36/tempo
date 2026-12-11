import {exercises} from './exercises.js';

export const goals = ['Düzen kazanmak','Güçlenmek','Kas geliştirmek','Kondisyon artırmak','Kilo kontrolü'];
export const equipmentOptions = {gym:'Spor salonu',home:'Dambıl + direnç bandı',bodyweight:'Ekipmansız'};
const schedules = {2:[1,4],3:[1,3,5],4:[1,2,4,6],5:[1,2,3,5,6]};
const levels = {'Başlangıç':0,'Orta':1,'İleri':2};
const candidates = {
  squat:['leg-press','goblet-squat','bodyweight-squat','box-squat'],
  squatB:['hack-squat','split-squat','box-squat','bodyweight-squat'],
  push:['machine-chest-press','dumbbell-floor-press','push-up','incline-push-up'],
  pushB:['dumbbell-bench-press','band-chest-press','kneeling-push-up','incline-push-up'],
  pull:['lat-pulldown','single-arm-dumbbell-row','band-row','prone-w-raise'],
  pullB:['seated-cable-row','band-row','prone-w-raise'],
  hinge:['machine-hip-thrust','dumbbell-rdl','glute-bridge'],
  hingeB:['seated-leg-curl','glute-bridge','quadruped-hip-extension'],
  shoulder:['machine-shoulder-press','dumbbell-lateral-raise','band-pull-apart','prone-w-raise'],
  arms:['triceps-pushdown','dumbbell-curl','band-curl','kneeling-push-up'],
  calf:['seated-calf-raise','dumbbell-calf-raise','standing-calf-raise'],
  core:['dead-bug','bird-dog','knee-plank'],
  coreB:['pallof-press','band-pallof-press','knee-side-plank','heel-taps'],
  cardio:['stationary-bike','outdoor-walk','march-in-place'],
  cardioB:['elliptical','outdoor-walk','march-in-place'],
};
const index = new Map(exercises.map(e=>[e.id,e]));
export function recommendPlan(profile,variant=0){
  if(!profile || ![profile.age,profile.height,profile.weight].every(v=>Number(v)>0)) throw new Error('Önce yaş, boy ve kilonu kaydet.');
  const age=Number(profile.age),height=Number(profile.height),weight=Number(profile.weight);
  if(age<18||age>100||height<100||height>250||weight<30||weight>350) throw new Error('Profil ölçülerini kontrol et.');
  const count=Number(profile.daysPerWeek??3),minutes=Number(profile.sessionMinutes??45),equipment=profile.equipment??'gym';
  if(!schedules[count]||![30,45,60].includes(minutes)||!equipmentOptions[equipment]||!(profile.experience in levels)||!goals.includes(profile.goal)||!['Hafif','Orta','Yoğun'].includes(profile.intensity)) throw new Error('Program tercihlerini kontrol et.');
  const novice=profile.experience==='Başlangıç', gentle=profile.intensity==='Hafif'||(novice&&age>=65);
  const conditioning=['Kondisyon artırmak','Kilo kontrolü'].includes(profile.goal);
  const strength=profile.goal==='Güçlenmek',hypertrophy=profile.goal==='Kas geliştirmek';
  const allowed=equipment==='gym'?null:new Set(equipment==='home'?['Dambıl','Bant','Vücut ağırlığı']:['Vücut ağırlığı']);
  function choose(slot,used,off=0){
    const eligible=candidates[slot].map(id=>index.get(id)).filter(e=>e&&!used.has(e.id)&&levels[e.level]<=levels[profile.experience]&&(!allowed||allowed.has(e.equipment)));
    const item=eligible[((Number(variant)||0)+off)%Math.max(1,eligible.length)];
    if(!item)return null;used.add(item.id);return item;
  }
  const baseSets=gentle?1:novice||minutes===30?2:hypertrophy&&profile.intensity==='Yoğun'&&minutes===60?4:3;
  const baseReps=strength&&!novice?'6–8':conditioning?'10–15':'8–12';
  const baseRest=strength?120:hypertrophy?90:60;
  const fullA=['squat','push','pull','hinge','core','shoulder','arms'];
  const fullB=['squatB','pushB','pullB','hingeB','coreB','shoulder','calf'];
  const upper=['push','pull','shoulder','pullB','arms','core'];
  const lower=['squat','hinge','squatB','hingeB','calf','coreB'];
  const split=count>=4&&!conditioning;
  const strengthSlots=count===5?[0,2,4]:count===4?[0,2]:[0,1,2];
  const seen={};let strengthN=0;
  const workouts=schedules[count].map((day,i)=>{
    const cardioDay=split?i===4:count>=4?!strengthSlots.includes(i):conditioning&&count===3&&i===1;
    const kind=cardioDay?'cardio':split?(strengthN%2===0?'upper':'lower'):(strengthN%2===0?'A':'B');
    if(!cardioDay)strengthN++;
    const off=seen[kind]=(seen[kind]??-1)+1;
    let slots=cardioDay?[off%2?'cardioB':'cardio','core','coreB']:split?(kind==='upper'?upper:lower):(kind==='A'?fullA:fullB);
    if(!cardioDay) slots=slots.slice(0,minutes===30?5:minutes===45?6:7);
    const used=new Set();
    const items=slots.map(slot=>choose(slot,used,off)).filter(Boolean).map(e=>{
      const core=e.group==='Karın',timed=e.id.includes('plank');
      return {id:e.id,sets:e.group==='Kardiyo'?1:core?2:baseSets,reps:e.group==='Kardiyo'?`${gentle?10:novice?15:minutes===30?15:25} dk`:timed?'15–25 sn':core?'8–10 / taraf':baseReps,rest:e.group==='Kardiyo'?0:core?45:baseRest};
    });
    if(conditioning&&!cardioDay&&minutes>=45){const e=choose('cardio',used,off);items.push({id:e.id,sets:1,reps:gentle?'5 dk':'10 dk',rest:0});}
    const seconds=items.reduce((s,e)=>{const n=Number(e.reps.match(/\d+/)?.[0]||10);return s+(e.reps.includes('dk')?n*60:e.sets*(e.reps.includes('sn')?n:(e.reps.includes('taraf')?2:1)*n*3)+(e.sets-1)*e.rest)+40;},480);
    return {name:(cardioDay?'Kardiyo + merkez':split?(kind==='upper'?'Üst vücut':'Alt vücut'):`Tam vücut ${kind}`)+(off>0?` ${off+1}`:''),days:[day],time:'18:00',notify:true,exercises:items,estimatedMinutes:Math.ceil(seconds/300)*5};
  });
  const notes=[
    `${profile.goal} hedefi için ${split?'üst/alt vücut dağılımı':conditioning?'kuvvet ve konuşma temposunda kardiyo':'tam vücut antrenmanları'} seçildi.`,
    `Her seansa 5 dakika kolay ısınma ekle. Son tekrarlar kontrollü olmalı; 2–3 tekrar daha yapabilecek durumda bırak.`,
    `Boy (${height} cm) ve kilo (${weight} kg) tek başına çalışma ağırlığını belirlemez. Otomatik kilogram yükü veya kalori reçetesi verilmez.`,
  ];
  if(novice)notes.push(`Başlangıç düzeyinde kuvvet hareketleri ${baseSets} setle başlar. Yoğun tercihi bu ilk alışma dönemini kaldırmaz.`);
  if(novice&&age>=65)notes.push('65 yaş ve üzeri başlangıç profili için daha sakin bir başlangıç seçildi. Sağlık durumuna göre uyarlama gerekebilir.');
  if(equipment==='bodyweight')notes.push('Ekipmansız planda sırt kontrol hareketleri var. Çekiş kuvveti için güvenli ankrajlı bant veya salon ekipmanı eklemek seçenekleri genişletir.');
  notes.push('Bu genel bir başlangıç önerisidir. Ağrı hissedersen dur; bilinen bir rahatsızlık veya sakatlığın varsa uygunluğunu uzmanla değerlendir.');
  return {title:`${profile.goal} · ${count} gün`,workouts,notes,summary:`${profile.experience} · ${profile.intensity} · ${equipmentOptions[equipment]}`,profile:{age,height,weight}};
}
