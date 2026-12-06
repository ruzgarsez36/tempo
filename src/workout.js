// Tam ekran antrenman: tek seferde tek hareket, set bitince dinlenme sayacı kendiliğinden başlar.
import {lastSession,unitFor,recordFor} from './progress.js';
import {awardRecords} from './hunter.js';
import {dateKey,completion} from './store.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>`<i data-lucide="${n}"></i>`;
const show=v=>v===undefined?'':String(v);
const parse=(text,max)=>{const t=String(text).trim().replace(',','.');if(!t)return 0;const n=Number(t);return /^\d+(\.\d+)?$/.test(t)&&n<=max?n:null;};
let timer=null,audio=null;
function beep(){try{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.4);}catch{}}
export function stopRest(){clearInterval(timer);timer=null;}

export function openWorkoutMode(ctx,program,date){
  const {state,exById,openModal,persist,refreshIcons,toast,mediaMarkup,bindPlayers,cleanupPlayers,finish}=ctx;
  const s=state();s.logs||={};
  const open=e=>Array.from({length:e.sets},(_,i)=>s.completed[`${date}:${program.id}:${e.id}:${i}`]).some(v=>!v);
  let index=Math.max(0,program.exercises.findIndex(open)),restUntil=0;
  openModal(program.name,'<div id="workout-mode"></div>',true);
  const root=document.getElementById('workout-mode');
  function tick(){
    const el=document.getElementById('rest-display');
    if(!el||!root.isConnected){stopRest();return;}
    const remain=Math.max(0,Math.ceil((restUntil-Date.now())/1000));
    el.innerHTML=restUntil?`<div class="rest-countdown">${icon('timer')}<strong>${remain?`${remain} sn`:'Sıradaki set!'}</strong><button type="button" class="text-button" id="stop-rest">${remain?'Geç':'Kapat'}</button></div>`:'';
    refreshIcons();
    const b=document.getElementById('stop-rest');if(b)b.onclick=()=>{stopRest();restUntil=0;el.innerHTML='';};
    if(restUntil&&!remain){stopRest();beep();navigator.vibrate?.(200);}
  }
  function startRest(seconds){stopRest();if(!seconds)return;restUntil=Date.now()+seconds*1000;tick();timer=setInterval(tick,500);}
  function draw(){
    cleanupPlayers();
    const e=program.exercises[index],x=exById(e.id),unit=unitFor(e.reps),last=lastSession(s,e.id,date),c=completion(s,date,program);
    const rows=Array.from({length:e.sets},(_,i)=>{
      const key=`${date}:${program.id}:${e.id}:${i}`,done=!!s.completed[key],log=s.logs[key];
      const previous=last?.sets.find(v=>v.set===i)||last?.sets.at(-1);
      const before=i?s.logs[`${date}:${program.id}:${e.id}:${i-1}`]:null;
      const hint=log||before||previous||{};
      return `<div class="set-row ${done?'done':''}" data-row="${i}"><b>Set ${i+1}</b><label>kg<input inputmode="decimal" data-kg value="${show(hint.kg||undefined)}" placeholder="0"></label><label>${unit}<input inputmode="decimal" data-reps value="${show(hint.reps||undefined)}" placeholder="${esc(e.reps)}"></label><button type="button" class="set-button ${done?'done':''}" data-set="${i}" data-key="${key}" aria-pressed="${done}" aria-label="Set ${i+1} tamamlandı">${icon('check')}</button></div>`;
    }).join('');
    root.innerHTML=`<div class="workout-summary"><span>Hareket ${index+1} / ${program.exercises.length}</span><strong>${c.done}/${c.total} set tamamlandı</strong></div><div class="progress-track"><span style="width:${c.percent}%"></span></div><h3 class="workout-name">${esc(x?.name||e.id)}</h3><p class="muted">${e.sets} set · ${esc(e.reps)} · ${e.rest} sn dinlenme</p><p class="last-time">${last?`Geçen sefer: ${last.sets.map(v=>v.kg?`${v.kg} kg × ${v.reps}`:`${v.reps} ${unit}`).join(' · ')}`:'Bu hareket için ilk kaydın.'}</p>${rows}<div id="rest-display" role="status" aria-live="polite"></div><button type="button" class="text-button" id="show-form">${icon('book-open')} Nasıl yapılır?</button><div id="form-guide" class="inline-form" hidden>${mediaMarkup(e.id)}${(x?.steps||[]).map(t=>`<p>• ${esc(t)}</p>`).join('')}</div><div class="workout-nav"><button type="button" class="button secondary" id="prev-exercise" ${index?'':'disabled'}>Önceki</button>${index<program.exercises.length-1?'<button type="button" class="button secondary" id="next-exercise">Sonraki hareket</button>':''}<button type="button" class="button primary" id="finish-workout">Antrenmanı bitir</button></div>`;
    refreshIcons();
    const read=row=>({kg:parse(row.querySelector('[data-kg]').value,1000),reps:parse(row.querySelector('[data-reps]').value,10000)});
    root.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{
      const row=b.closest('[data-row]'),key=b.dataset.key,{kg,reps}=read(row),done=!s.completed[key];
      if(done&&(kg===null||reps===null)){toast('Kilo ve tekrar için yalnızca sayı yaz.');return;}
      try{audio||=new AudioContext();audio.resume();}catch{}
      const current=state();current.logs||={};
      current.completed[key]=done;
      if(done){if(kg||reps)current.logs[key]={kg,reps};else delete current.logs[key];}
      if(!persist())return;
      b.classList.toggle('done',done);row.classList.toggle('done',done);b.setAttribute('aria-pressed',String(done));
      const n=completion(current,date,program);
      root.querySelector('.workout-summary strong').textContent=`${n.done}/${n.total} set tamamlandı`;
      root.querySelector('.progress-track span').style.width=`${n.percent}%`;
      if(done&&n.percent<100)startRest(e.rest);
      if(n.percent===100)toast('Tüm setler tamam! "Antrenmanı bitir"e dokun.');
    });
    root.querySelectorAll('[data-row] input').forEach(input=>input.onchange=()=>{
      const row=input.closest('[data-row]'),key=row.querySelector('[data-set]').dataset.key;
      if(!s.completed[key])return;
      const {kg,reps}=read(row);
      if(kg===null||reps===null){toast('Kilo ve tekrar için yalnızca sayı yaz.');return;}
      if(kg||reps)state().logs[key]={kg,reps};else delete state().logs[key];
      persist();
    });
    root.querySelector('#show-form').onclick=()=>{const el=root.querySelector('#form-guide');el.hidden=!el.hidden;if(!el.hidden)bindPlayers(el);else el.querySelectorAll('video').forEach(v=>v.pause());};
    const move=step=>()=>{index+=step;draw();};
    root.querySelector('#prev-exercise').onclick=move(-1);
    const next=root.querySelector('#next-exercise');if(next)next.onclick=move(1);
    root.querySelector('#finish-workout').onclick=()=>{
      stopRest();
      const current=state();
      // Rekor ödülü yalnızca bugünün antrenmanında verilir.
      const records=date===dateKey()?program.exercises.filter(v=>recordFor(current,v.id,date)).map(v=>v.id):[];
      const earned=awardRecords(current.hunter,date,records);
      if(earned)persist();
      finish(earned?`Yeni rekor! +${earned.xp} XP, +${earned.count} güç.`:'Antrenman kaydın saklandı.');
    };
    if(restUntil>Date.now())tick();
  }
  draw();
}
