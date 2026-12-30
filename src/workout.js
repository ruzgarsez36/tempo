// Tam ekran antrenman: tek seferde tek hareket, set bitince dinlenme sayacı kendiliğinden başlar.
import {icon,esc,num,bar,act,button,iconButton} from './ui.js';
import {app,actions,inputs,commit,persist,openSheet,closeAll,refreshSheet,toast,confirmSheet} from './app.js';
import {dateKey,fmtDate} from './dates.js';
import {exercisesOn,completion,sessionKey,DONE_RATIO} from './training.js';
import {lastSession,unitFor,recordFor,nextLoad,loadLabel,loadStep,isAssisted} from './progress.js';
import {finishWorkout,streak,bossInfo,workoutXp} from './hunter.js';
import {exById,guide,readGuide} from './views/training.js';
import {thumb,bindPlayers,cleanupPlayers} from './exercise-media.js';

let w=null;      // {id, date, index, openedAt, restUntil, restTotal}
let timer=null,audio=null,lock=null;
const program=()=>app.state.programs.find(p=>p.id===w.id);
const items=()=>exercisesOn(program(),w.date);
const keyOf=(e,i)=>`${w.date}:${w.id}:${e.id}:${i}`;
const doneSets=e=>Array.from({length:e.sets},(_,i)=>!!app.state.completed[keyOf(e,i)]).filter(Boolean).length;
const parse=(text,max)=>{const t=String(text??'').trim().replace(',','.');if(!t)return 0;const n=Number(t);return /^\d+(\.\d+)?$/.test(t)&&n<=max?n:null;};
const show=v=>v?String(v).replace('.',','):'';
export const volumeText=kg=>kg>=1000?`${num(kg/1000,1)} ton`:`${num(kg)} kg`;
const clock=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

/* ---- dinlenme sayacı, ses, açık ekran ---- */
function beep(){try{for(const [at,f] of [[0,880],[.18,1175]]){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f;g.gain.value=.16;o.connect(g);g.connect(audio.destination);o.start(audio.currentTime+at);o.stop(audio.currentTime+at+.15);}}catch{/* ses kapalı */}}
function startRest(seconds){if(!seconds)return;w.restTotal=seconds;w.restUntil=Date.now()+seconds*1000;tick();clearInterval(timer);timer=setInterval(tick,250);}
function stopRest(){clearInterval(timer);timer=null;if(w)w.restUntil=0;drawRest();}
function tick(){
  if(!w){clearInterval(timer);timer=null;return;}
  if(w.restUntil&&Date.now()>=w.restUntil){beep();navigator.vibrate?.([120,60,120]);w.restUntil=0;clearInterval(timer);timer=null;w.ready=Date.now();setTimeout(drawRest,4000);}
  drawRest();
}
function drawRest(){
  const el=document.getElementById('rest');if(!el||!w)return;
  if(w.restUntil){const left=Math.max(0,(w.restUntil-Date.now())/1000);
    if(!el.querySelector('.rest-time'))el.innerHTML=`<span class="rest-time"></span>${bar(100,'rest')}<button type="button" class="btn slim soft" ${act('rest-add',-15)} aria-label="15 saniye kısalt"><span>−15</span></button><button type="button" class="btn slim soft" ${act('rest-add',15)} aria-label="15 saniye uzat"><span>+15</span></button><button type="button" class="btn slim soft" ${act('rest-skip')}><span>Geç</span></button>`;
    el.querySelector('.rest-time').textContent=clock(Math.ceil(left));el.querySelector('.bar i').style.width=`${Math.min(100,left/w.restTotal*100)}%`;el.className='rest on';}
  else if(w.ready&&Date.now()-w.ready<3900){el.innerHTML=`<b>${icon('bell')} Sıradaki set</b>`;el.className='rest on go';}
  else{el.innerHTML='';el.className='rest';}
}
actions['rest-add']=n=>{if(!w?.restUntil)return;w.restUntil=Math.max(Date.now()+1000,w.restUntil+Number(n)*1000);w.restTotal=Math.max(w.restTotal,(w.restUntil-Date.now())/1000);drawRest();};
actions['rest-skip']=()=>stopRest();
async function keepAwake(){try{if(w&&!lock&&document.visibilityState==='visible'){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null;});}}catch{/* desteklenmiyor */}}
export function onVisible(){if(w)keepAwake();}

/* ---- açılış ---- */
actions.workout=(id,_,date=dateKey())=>{
  const p=app.state.programs.find(x=>x.id===id);if(!p)return;
  if(app.state.loadError){toast('Önce geçerli yedeğini yükle.');return;}
  w={id,date,index:0,openedAt:Date.now(),restUntil:0,restTotal:0,ready:0};
  const open=items().findIndex(e=>doneSets(e)<e.sets);w.index=Math.max(0,open);
  closeAll();
  openSheet({title:p.name,full:true,view:moveView,foot:footView,tools:()=>`<button type="button" class="text" ${act('wo-finish')}>Bitir</button>`,bind:()=>{drawRest();keepAwake();},onClose:leaveWorkout});
};
function leaveWorkout(){
  const c=completion(app.state,w.date,program()),saved=app.state.sessions[sessionKey(w.date,w.id)];
  if(c.done===c.total&&!saved?.end){finish();return false;}
  if(c.done&&!saved?.end)toast('Ara verdin. “Bugün” ekranından kaldığın yerden devam edebilirsin.');
  closeUp();
}
function closeUp(){clearInterval(timer);timer=null;w=null;lock?.release?.().catch(()=>{});lock=null;setTimeout(()=>app.render(),0);}

/* ---- hareket ekranı ---- */
function hintFor(e,i){
  const log=app.state.logs[keyOf(e,i)];if(log)return log;
  const range=/^(\d+)(?:\s*[–-]\s*(\d+))?/.exec(e.reps),low=Number(range?.[1])||0,high=Number(range?.[2])||low;
  for(let n=i-1;n>=0;n--){const before=app.state.logs[keyOf(e,n)];if(before)return before;}     // follow what was just lifted
  const last=lastSession(app.state,e.id,w.date),set=last?.sets.find(s=>s.set===i)||last?.sets.at(-1);
  return set?{kg:set.kg,reps:high?Math.min(high,Math.max(low,set.reps)):set.reps}:{kg:0,reps:low};
}
function adviceView(e,x){
  if(doneSets(e))return '';
  const a=nextLoad(app.state,x,e.reps,w.date);if(!a)return '';
  const kg=`${num(a.kg,2)} kg`,help=isAssisted(e.id);
  const text={up:help?`Destek ağırlığını ${kg} yap. Geçen sefer her sette en az ${a.worst} tekrar çıktın.`:`${kg} dene. Geçen sefer ${num(a.from,2)} kg ile her sette en az ${a.worst} tekrar yaptın.`,
    reps:`${kg} kalsın, ${a.high+1}–${a.high+3} tekrar dene. Bir üst ağırlık henüz erken.`,
    down:`${kg} yap. Geçen sefer tekrarlar ${a.low} altında kaldı, formunu koru.`,
    same:`${kg} kalsın, her sette ${a.high} tekrara yaklaş.`}[a.kind];
  return `<div class="advice"><span>${icon(a.kind==='down'?'trending-down':'trending-up')}</span><p>${text}</p>${a.kg!==hintFor(e,0).kg?button('Uygula','wo-advice',{arg:a.kg,tone:'soft slim'}):''}</div>`;
}
function setRow(e,i,label,unit){
  const done=!!app.state.completed[keyOf(e,i)],v=hintFor(e,i);
  return `<div class="set ${done?'done':''}" data-set="${i}"><b>${i+1}</b>
    ${label?`<span class="stepper">${iconButton('minus','wo-step','Kiloyu azalt',`${i}:-1`,'small')}<input inputmode="decimal" data-kg value="${show(v.kg)}" placeholder="0" aria-label="${i+1}. set, ${label}" data-change="wo-value" data-arg="${i}">${iconButton('plus','wo-step','Kiloyu artır',`${i}:1`,'small')}</span>`:''}
    <input inputmode="decimal" data-reps value="${show(v.reps)}" placeholder="0" aria-label="${i+1}. set, ${unit}" data-change="wo-value" data-arg="${i}">
    <button type="button" class="tick" ${act('wo-set',i)} aria-pressed="${done}" aria-label="${i+1}. seti ${done?'geri al':'tamamla'}">${icon('check')}</button></div>`;
}
function moveView(){
  const list=items(),e=list[w.index],x=exById(e.id),unit=unitFor(e.reps),label=loadLabel(x,e.reps),last=lastSession(app.state,e.id,w.date),c=completion(app.state,w.date,program());
  const past=w.date!==dateKey()?`<p class="tip">${fmtDate(w.date)} için kayıt giriyorsun.</p>`:'';
  return `<div class="wo-steps">${list.map((m,i)=>{const n=doneSets(m);return `<button type="button" class="${i===w.index?'now':''}" ${act('wo-jump',i)} aria-label="${i+1}. hareket: ${esc(exById(m.id)?.name||m.id)}, ${n} / ${m.sets} set"><i style="width:${n/m.sets*100}%"></i></button>`;}).join('')}</div>${past}
    <div class="wo-move"><button type="button" class="wo-thumb" ${act('wo-guide')} aria-label="Nasıl yapıldığını göster">${thumb(e.id)}</button><div><h3>${esc(x?.name||e.id)}</h3><p>${e.sets} × ${esc(e.reps)}${e.rest?`, ${e.rest} sn ara`:''}</p><button type="button" class="text" ${act('wo-guide')}>Nasıl yapılır?</button></div></div>
    ${last?`<p class="wo-last">Geçen sefer ${last.sets.map(s=>s.kg?`${num(s.kg,2)}×${num(s.reps)}`:num(s.reps)).join('  ')}${last.sets.some(s=>s.kg)?'':` ${unit}`}</p>`:''}${x?adviceView(e,x):''}
    <div class="sets ${label?'':'no-load'}"><div class="set-head"><span></span>${label?`<span>${label}</span>`:''}<span>${unit}</span><span></span></div>${Array.from({length:e.sets},(_,i)=>setRow(e,i,label,unit)).join('')}</div>
    <p class="wo-total">${w.index+1} / ${list.length} hareket, ${c.done} / ${c.total} set</p>`;
}
function footView(){
  const list=items(),e=list[w.index],here=doneSets(e)===e.sets,c=completion(app.state,w.date,program()),next=nextOpen(list);
  const main=c.done===c.total?button('Antrenmanı bitir','wo-finish',{tone:'go',ico:'check',wide:true}):next<0||next===w.index?(w.index<list.length-1?button(`Sonraki: ${esc(exById(list[w.index+1].id)?.name||'')}`,'wo-jump',{arg:w.index+1,wide:true}):button('Antrenmanı bitir','wo-finish',{ico:'check',wide:true})):button(`Sonraki: ${esc(exById(list[next].id)?.name||'')}`,'wo-jump',{arg:next,tone:here?'go':'soft',wide:true});
  return `<div id="rest" class="rest" role="status" aria-live="off"></div><div class="wo-nav">${iconButton('chevron-left','wo-jump','Önceki hareket',w.index-1,w.index?'':'off')}${main}</div>`;
}
/** The next exercise with open sets after this one, wrapping around; -1 when none is left. */
function nextOpen(list){for(let n=1;n<=list.length;n++){const i=(w.index+n)%list.length;if(doneSets(list[i])<list[i].sets)return i;}return -1;}
actions['wo-jump']=i=>{const n=Number(i);if(!w||n<0||n>=items().length)return;w.index=n;refreshSheet();document.querySelector('.sheet-body').scrollTop=0;};
actions['wo-guide']=()=>{const x=exById(items()[w.index].id);if(!x)return;openSheet({title:x.name,view:()=>guide(x),bind:root=>bindPlayers(root),leave:cleanupPlayers});readGuide();};
const rowOf=i=>document.querySelector(`.set[data-set="${i}"]`);
const read=i=>{const row=rowOf(i),kg=row.querySelector('[data-kg]');return {kg:kg?parse(kg.value,1000):0,reps:parse(row.querySelector('[data-reps]').value,10000)};};
actions['wo-step']=arg=>{
  const [i,dir]=arg.split(':').map(Number),e=items()[w.index],step=loadStep(exById(e.id)?.equipment),input=rowOf(i).querySelector('[data-kg]'),now=parse(input.value,1000)||0;
  input.value=show(Math.max(0,Math.round((now+dir*step)*100)/100))||'0';
  for(let n=i+1;n<e.sets;n++)if(!app.state.completed[keyOf(e,n)])rowOf(n).querySelector('[data-kg]').value=input.value;    // later open sets follow
  saveValue(i);
};
actions['wo-advice']=kg=>{const e=items()[w.index],range=/^(\d+)/.exec(e.reps);for(let i=0;i<e.sets;i++){if(app.state.completed[keyOf(e,i)])continue;rowOf(i).querySelector('[data-kg]').value=show(Number(kg));if(range)rowOf(i).querySelector('[data-reps]').value=range[1];}document.querySelector('.advice')?.remove();};
function saveValue(i){const e=items()[w.index],key=keyOf(e,i);if(!app.state.completed[key])return;const v=read(i);if(v.kg===null||v.reps===null){toast('Yalnızca sayı yaz.');return;}if(v.kg||v.reps)app.state.logs[key]=v;else delete app.state.logs[key];persist();}
inputs['wo-value']=(_,i)=>saveValue(Number(i));
actions['wo-set']=arg=>{
  const i=Number(arg),e=items()[w.index],key=keyOf(e,i),done=!app.state.completed[key],v=read(i);
  if(done&&(v.kg===null||v.reps===null)){toast('Kilo ve tekrar için yalnızca sayı yaz.');return;}
  try{audio||=new AudioContext();audio.resume();}catch{/* ses yok */}
  const s=app.state,session=sessionKey(w.date,w.id);
  if(done){s.completed[key]=true;if(v.kg||v.reps)s.logs[key]=v;else delete s.logs[key];}else{delete s.completed[key];delete s.logs[key];}
  s.sessions[session]={start:s.sessions[session]?.start||(w.date===dateKey()?w.openedAt:0),end:0,done:0,total:0};
  if(!persist())return;
  const c=completion(s,w.date,program());
  if(done&&c.done<c.total&&w.date===dateKey())startRest(e.rest);else if(!done)stopRest();
  refreshSheet();
};

/* ---- bitiş ---- */
actions['wo-finish']=()=>{
  const c=completion(app.state,w.date,program());
  if(!c.done){toast('Henüz set işaretlemedin.');return;}
  if(c.done===c.total){finish();return;}
  const need=Math.ceil(c.total*DONE_RATIO),enough=c.done>=need;
  confirmSheet('Antrenman bitsin mi?',enough?`${c.total-c.done} set eksik ama antrenman sayılır. Setlerin kadar, +${workoutXp(app.state,w.date,program(),c.done/c.total)} XP alırsın.`:`${c.done} / ${c.total} set yaptın. Günün görevinin sayılması için en az ${need} set gerekiyor. Yaptıkların yine kaydedilir.`,'Bitir',finish,enough?'go':'soft');
};
function finish(){
  const {id,date}=w,p=program(),list=items(),records=list.map(e=>({id:e.id,...recordFor(app.state,e.id,date)})).filter(r=>r.type);
  let volume=0;for(const e of list)if(!isAssisted(e.id))for(let i=0;i<e.sets;i++){const k=keyOf(e,i),log=app.state.logs[k];if(app.state.completed[k]&&log)volume+=log.kg*log.reps;}
  const started=app.state.sessions[sessionKey(date,id)]?.start||0;
  clearInterval(timer);timer=null;w=null;lock?.release?.().catch(()=>{});lock=null;
  closeAll();
  const result=commit(s=>finishWorkout(s,date,p,records.map(r=>r.id)),'',{});
  if(!result)return;
  const mins=started?Math.max(1,Math.round((Date.now()-started)/6e4)):0,gate=bossInfo(app.state.hunter,date),days=streak(app.state,dateKey());
  openSheet({title:result.done===result.total?'Antrenman tamam':'Antrenman kaydedildi',view:()=>`<div class="summary"><p class="xp">+${num(result.earned)} XP</p>
    <div class="trio">${mins&&mins<300?`<span><b>${mins}</b>dakika</span>`:''}<span><b>${result.done}</b>set</span>${volume?`<span><b>${volumeText(volume)}</b>kaldırdın</span>`:''}</div>
    ${records.length?`<h3>${icon('trophy')} ${records.length} yeni rekor</h3><ul class="log">${records.map(r=>`<li><span>${esc(exById(r.id)?.name||r.id)}</span><span>${r.type==='kg'?`${num(r.value,2)} kg<small>önceki ${num(r.previous,2)} kg</small>`:`${r.value} tekrar<small>${r.kg?`${num(r.kg,2)} kg ile, `:''}önceki ${r.previous}</small>`}</span></li>`).join('')}</ul>`:''}
    <p class="hint">${days?`${days} gün seri. `:''}Haftalık kapı: ${gate.count} / ${gate.target} gün${gate.defeated?', yenildi':''}.</p></div>`,foot:()=>'<button type="button" class="btn go wide" data-act="close-sheet"><span>Tamam</span></button>'});
}
