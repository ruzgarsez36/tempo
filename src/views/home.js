// "Bugün": one screen that answers what to do today.
import {icon,esc,num,bar,act,button,iconButton} from '../ui.js';
import {fighterFor,fighterImage} from '../fighter-stages.js';
import {levelInfo,totalXp,titlesFor,freePoints,questsFor,bossInfo,streak,workoutXp} from '../hunter.js';
import {todayWorkout,nextSession,missedSession,missedPlanWeeks,exercisesOn,estimateMinutes,setCount} from '../training.js';
import {planInfo,hasComeback,PLANS} from '../comeback.js';
import {targets,dayTotals} from '../nutrition.js';
import {shakePortions} from '../recipes.js';
import {nearName} from '../dates.js';
import {isHidden,weekNote} from './training.js';

export const litres=ml=>num(ml/1000,2);
export function statusPanel(state,today){
  const h=state.hunter,l=levelInfo(totalXp(h)),days=streak(state,today),title=titlesFor(h).find(t=>t.id===h.title)?.name,points=freePoints(h);
  return `<button type="button" class="status" ${act('go','hero')} aria-label="Karakterini aç. Seviye ${l.level}">
    <span class="bust"><img src="${fighterImage(h.style,l.level)}" alt="${esc(fighterFor(h.style).name)}" width="210" height="315" decoding="async"></span>
    <span class="status-info"><span class="status-top"><b>${esc(state.profile.name||'Sporcu')}</b><span class="lv">Seviye <strong>${l.level}</strong></span></span>
    ${bar(l.percent,'xp seg','Seviye ilerlemesi')}
    <span class="status-low"><span>${num(l.progress)} / ${num(l.needed)} XP</span>${days?`<span class="fire">${icon('flame')}${days} gün seri</span>`:`<span>${esc(title)}</span>`}</span>
    ${points?`<span class="points">${points} yetenek puanın var</span>`:''}</span></button>`;
}
const meta=items=>`${items.length} hareket, ${setCount(items)} set, yaklaşık ${estimateMinutes(items)} dakika`;
const minutes=s=>s.start&&s.end>s.start?Math.round((s.end-s.start)/6e4):0;
function workoutCard(state,today){
  const w=todayWorkout(state,today),p=w.program,s=w.session;
  if(w.kind==='planned'||w.kind==='active'){
    const items=exercisesOn(p,today),active=w.kind==='active';
    return `<section class="today"><div class="today-top"><h2>${esc(p.name)}</h2><span>${active?`${s.done} / ${s.total} set`:p.days.length?esc(p.time):''}</span></div>
      ${active?bar(s.percent,'','Antrenman ilerlemesi'):`<p>${meta(items)}</p>`}
      <div class="today-go"><button type="button" class="btn go wide" ${act('workout',p.id)}>${icon('play')}<span>${active?'Devam et':'Başla'}</span><em>+${num(workoutXp(state,today,p))} XP</em></button>${active?'':iconButton('moon','rest-day','Bugün dinlenmek istiyorum')}</div></section>`;
  }
  if(w.kind==='done'||w.kind==='short'){
    const time=minutes(s),next=nextSession(state,today);
    return `<section class="today ${w.kind==='done'?'ok':''}"><div class="today-top"><h2>${esc(p.name)}</h2>${w.kind==='done'?`<span class="mark">${icon('check')}Tamam</span>`:`<span>${s.done} / ${s.total} set</span>`}</div>
      <p>${s.done} set${time?`, ${time} dakika`:''}.${next?` Sıradaki antrenman ${nearName(next.date,today).toLocaleLowerCase('tr')}: ${esc(next.program.name)}.`:''}</p>
      ${w.kind==='short'?`<div class="today-go">${button('Kaldığın yerden devam et','workout',{arg:p.id,tone:'go',ico:'play',wide:true})}</div>`:''}</section>`;
  }
  if(w.kind==='rest'){
    const next=nextSession(state,today),missed=missedSession(state,today);
    return `<section class="today rest"><div class="today-top"><h2>Dinlenme günü</h2><span class="mark">${icon('moon')}Sayıldı</span></div>
      <p>${next?`Sıradaki antrenman ${nearName(next.date,today).toLocaleLowerCase('tr')}: ${esc(next.program.name)}.`:'Bugün planında antrenman yok.'}</p>
      ${missed?`<div class="makeup"><span>${nearName(missed.date,today)} kaçan: <b>${esc(missed.program.name)}</b></span>${button('Bugün yap','workout',{arg:missed.program.id})}</div>`:''}</section>`;
  }
  const rested=state.hunter.days[today]?.facts.includes('rest');
  if(w.kind==='free')return `<section class="today"><div class="today-top"><h2>${rested?'Bugün dinleniyorsun':'Bugün ne yapıyorsun?'}</h2></div><p>Programlarında gün seçili değil, istediğini başlatabilirsin.</p>
      <div class="today-go">${button('Program seç','go',{arg:'training/program',tone:'go',ico:'dumbbell',wide:true})}${rested?'':iconButton('moon','rest-day','Bugün dinlenmek istiyorum')}</div></section>`;
  return `<section class="today"><div class="today-top"><h2>İlk programını kur</h2></div><p>Günlerini ve hedefini seç, haftalık programını Tempo dizsin. İstersen hareketleri kendin de seçebilirsin.</p>
      <div class="today-go column">${button('Otomatik oluştur','auto',{tone:'go',ico:'sparkles'})}${button('Program oluştur','program-new',{ico:'plus'})}</div></section>`;
}
const note=(title,text,buttons)=>`<section class="note"><b>${title}</b><p>${text}</p><div>${buttons}</div></section>`;
function notices(state,today){
  const plan=planInfo(state,today);
  if(plan?.finished)return note(`${plan.total} haftalık planın süresi doldu.`,'Yeniden başlatınca 1. hafta hafif geçer, vücudun toparlanır. Ağırlıkların ve geçmişin kalır.',`${button('Planı yeniden başlat','plan-restart',{tone:'go'})}${button('Otomatik oluştur','auto')}`);
  const missed=plan?missedPlanWeeks(state,today):0;
  if(missed&&!isHidden(weekNote(plan))){
    const stay=button('Böyle devam et','dismiss',{arg:weekNote(plan)});
    return missed>2?note('Uzun bir ara verdin.','Planı hafif geçen 1. haftadan yeniden başlatmak daha güvenli olur. Kayıtların kalır.',`${button('Baştan başlat','plan-restart',{tone:'go'})}${stay}`)
      :note(missed>1?`Son ${missed} haftada antrenmanların çoğu kaçtı.`:'Geçen hafta antrenmanların çoğu kaçtı.',`Plan ${plan.week+1}. haftaya geçti. ${plan.week+1-missed}. haftadan devam etmek daha rahat olur.`,`${button(`${plan.week+1-missed}. haftaya dön`,'plan-back',{arg:missed,tone:'go'})}${stay}`);
  }
  if(!plan&&state.programs.length&&!hasComeback(state)&&!isHidden('sob'))return note(PLANS.sob.title,'Haftada 4 gün, 6 hafta. Setler ve ağırlıklar her hafta kendiliğinden ilerler.',`${button('Planı kur','plan-install',{tone:'go'})}${button('Gizle','dismiss',{arg:'sob'})}`);
  return '';
}
function ago(){
  try{const min=Math.round((Date.now()-Number(localStorage.getItem('tempo.lastWater')))/6e4);
    return min<1?'Son içiş az önce':min<60?`Son içiş ${min} dakika önce`:min<16*60?`Son içiş ${Math.floor(min/60)} saat önce`:'';}catch{return '';}
}
export function waterGauge(state,today){
  const ml=state.water[today]||0,goal=Number(state.profile.waterGoal)||2000,full=ml>=goal,q=questsFor(state,today).find(q=>q.id==='hydrate');
  return `<section class="gauge water ${full?'full':''}"><div class="gauge-top"><h3>Su</h3>${iconButton('bell','water-alarm','Su alarmı kur','','small')}</div>
    <p class="big">${litres(ml)}<small> / ${litres(goal)} litre</small></p>${bar(ml/goal*100,'water','Su hedefi')}
    <p class="hint">${full?'Hedef tamam':(ml?ago():'')||`Dolunca +${q.xp} XP`}</p>
    <div class="gauge-go">${iconButton('minus','water','250 ml geri al',-250)}<button type="button" class="btn soft" ${act('water',250)} aria-label="250 mililitre su ekle"><span>+250 ml</span></button></div></section>`;
}
function foodGauge(state,today){
  const n=state.nutrition,entries=n.log[today]||[],t=targets(n),sum=dayTotals(entries),shake=shakePortions(entries)<1;
  if(!t)return `<section class="gauge food"><div class="gauge-top"><h3>Yemek</h3></div><p class="big">${num(sum.kcal)}<small> kcal</small></p><p class="hint">Boy, kilo ve hedefini gir, günlük kalorini hesaplayalım.</p><div class="gauge-go">${button('Hedef kur','food-goal')}</div></section>`;
  return `<section class="gauge food"><div class="gauge-top"><h3>Yemek</h3></div>
    <p class="big">${num(sum.kcal)}<small> / ${num(t.kcal)} kcal</small></p>${bar(sum.kcal/t.kcal*100,'food','Kalori hedefi')}
    <p class="hint">Protein ${num(sum.p)} / ${t.protein} g</p>
    <div class="gauge-go">${shake?`<button type="button" class="btn soft" ${act('shake-drink',1)} aria-label="Shake içtim, günlüğe ekle"><span>Shake</span></button>${iconButton('plus','food-pick','Yemek ekle')}`:button('Ekle','food-pick',{ico:'plus',aria:'Yemek ekle'})}</div></section>`;
}
const SHOWN=['drill','guide','side'];
export function questList(state,today){
  const all=questsFor(state,today),done=all.filter(q=>q.claimed).length,gate=bossInfo(state.hunter,today);
  return `<section class="quests"><div class="head"><h2>Görevler</h2><span class="pips" role="img" aria-label="${done} / ${all.length} tamam">${all.map(q=>`<i class="${q.claimed?'on':''}"></i>`).join('')}</span></div>
    ${all.filter(q=>SHOWN.includes(q.id)).map(q=>`<div class="quest ${q.claimed?'done':''}"><span class="lead">${icon(q.claimed?'check':q.icon)}</span><span class="txt"><b>${esc(q.name)}</b>${q.claimed?'':`<small>+${q.xp} XP</small>`}</span>${q.claimed||q.blocked?'':button(q.id==='guide'?'Aç':'Yaptım','quest',{arg:q.id,tone:'soft slim'})}</div>`).join('')}
    <button type="button" class="quest gate ${gate.defeated?'done':''}" ${act('go','hero')}><span class="lead">${icon(gate.defeated?'check':'swords')}</span><span class="txt"><b>${gate.defeated?`${gate.name} yenildi`:`Haftalık kapı: ${gate.name}`}</b>${bar(gate.defeated?100:gate.count/gate.target*100,'gate','Haftalık kapı')}</span><span class="end">${gate.count} / ${gate.target} gün</span></button></section>`;
}
export const homeView=(state,today)=>`${statusPanel(state,today)}${notices(state,today)}${workoutCard(state,today)}<div class="gauges">${waterGauge(state,today)}${foodGauge(state,today)}</div>${questList(state,today)}`;
