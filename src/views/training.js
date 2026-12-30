// "Antrenman": program, takvim, gelişim ve hareketler.
import {icon,esc,num,bar,act,button,iconButton,head,line,field,options,empty} from '../ui.js';
import {app,actions,inputs,forms,commit,go,openSheet,refreshSheet,closeSheet,closeAll,confirmSheet,toast} from '../app.js';
import {exercises} from '../exercises.js';
import {programRating} from '../difficulty.js';
import {uid,validateState} from '../store.js';
import {dateKey,addDays,daysBetween,weekDays,weekdayOf,fmtDate,nearName,DAY_SHORT,DAY_LONG,MONDAY_FIRST} from '../dates.js';
import {agendaFor,exercisesOn,sessionOf,calendarStatus,isPlannedRest,estimateMinutes,setCount,weekStats,setsByGroup,trainingDays,LEVEL_TEXT} from '../training.js';
import {planInfo,isComeback,editComeback,installComebackPlan,restartPlan,stepBack} from '../comeback.js';
import {exerciseHistory,trainedExercises,workoutDays,weightTrend,isAssisted} from '../progress.js';
import {recommendPlan} from '../recommendations.js';
import {claim} from '../quests.js';
import {fold} from '../nutrition.js';
import {mediaMarkup,bindPlayers,cleanupPlayers,thumb,hasVideo,missingVideos,mb,videoStore} from '../exercise-media.js';

export const TRAINING_TABS=[['program','Program'],['calendar','Takvim'],['progress','Gelişim'],['library','Hareketler']];
const byId=new Map(exercises.map(e=>[e.id,e]));
export const exById=id=>byId.get(id);
const today=()=>dateKey();
const nameOf=id=>exById(id)?.name||id;
const groupOf=id=>exById(id)?.group;
const GROUPS=['Tümü','Göğüs','Sırt','Omuz','Bacak','Kalça','Kol','Karın','Kardiyo'];
const minutesOf=s=>s.start&&s.end>s.start?Math.round((s.end-s.start)/6e4):0;

/* ---------- Program ---------- */
const MARK={done:['check','Yapıldı'],partial:['ellipsis','Yarım kaldı'],missed:['x','Kaçtı'],planned:['dumbbell','Planlı'],rest:['moon','Dinlenme'],free:['','Boş']};
const mark=status=>`<span class="mark-dot ${status}" title="${MARK[status][1]}">${MARK[status][0]?icon(MARK[status][0]):''}</span>`;
function weekStrip(state){
  const now=today(),days=weekDays(now),status=calendarStatus(state,days,now);
  return `<div class="week">${days.map(d=>`<button type="button" class="${d===now?'now':''}" ${act('open-day',d)} aria-label="${fmtDate(d)}, ${MARK[status.get(d)][1]}"><small>${DAY_SHORT[weekdayOf(d)]}</small>${mark(status.get(d))}<b>${Number(d.slice(8))}</b></button>`).join('')}</div>`;
}
const daysText=p=>p.days.length?`${MONDAY_FIRST.filter(d=>p.days.includes(d)).map(d=>p.days.length===1?DAY_LONG[d]:DAY_SHORT[d]).join(', ')} ${p.time}`:'Gün seçilmedi';
function programRow(p,state){
  const now=today(),items=exercisesOn(p,now),s=sessionOf(state,now,p),isToday=agendaFor(state,now).some(e=>e.programId===p.id);
  return `<div class="program ${isToday?'now':''}"><button type="button" class="program-main" ${act('program',p.id)}><b>${esc(p.name)}</b><small>${isToday?`Bugün ${p.time}`:daysText(p)}, ${estimateMinutes(items)} dakika</small></button>
    ${s.finished?`<span class="mark-dot done">${icon('check')}</span>`:iconButton('play','workout',`${p.name} antrenmanını başlat`,p.id,isToday?'go':'')}</div>`;
}
const order=p=>Math.min(9,...p.days.map(d=>(d+6)%7));
function planHead(state){
  const plan=planInfo(state,today());if(!plan)return '';
  return `<section class="plan"><div class="plan-top"><h2>${esc(plan.title)}</h2>${iconButton('ellipsis','plan-menu','Plan seçenekleri','','small')}</div>
    <div class="plan-weeks" role="img" aria-label="${plan.week+1}. hafta, toplam ${plan.total}">${Array.from({length:plan.total},(_,i)=>`<i class="${i<plan.week||plan.finished?'on':i===plan.week?'now':''}"></i>`).join('')}</div>
    <p><b>${plan.finished?'Plan bitti.':`${plan.week+1}. hafta: ${plan.name}`}</b> ${plan.finished?'Yeniden başlatabilir ya da yeni bir plan seçebilirsin.':plan.tip}</p>${plan.finished?button('Planı yeniden başlat','plan-restart',{tone:'go'}):''}</section>`;
}
function programTab(state){
  if(!state.programs.length)return empty('Henüz programın yok','Hedefine göre haftalık bir plan önerelim ya da hareketleri kendin seç.',`${button('Plan öner','suggest',{tone:'go',ico:'sparkles'})}${button('Program oluştur','program-new',{ico:'plus'})}`);
  return `${weekStrip(state)}${planHead(state)}<section class="stack">${[...state.programs].sort((a,b)=>order(a)-order(b)).map(p=>programRow(p,state)).join('')}</section>
    <div class="pair">${button('Yeni program','program-new',{ico:'plus'})}${button('Plan öner','suggest',{ico:'sparkles'})}</div>`;
}
actions['plan-menu']=()=>openSheet({title:'Plan seçenekleri',view:()=>{const plan=planInfo(app.state,today());return plan?`<p class="lead-text">${plan.finished?'Planın bütün haftaları geçti.':`${plan.week+1}. haftadasın. Set ve tekrarlar her hafta kendiliğinden değişir.`}</p>
  ${plan.week&&!plan.finished?line({name:'plan-back',arg:1,ico:'rotate-ccw',title:`${plan.week}. haftaya dön`,sub:'Bu hafta ağır geldiyse ya da ara verdiysen'}):''}
  ${line({name:'plan-restart',ico:'repeat-2',title:'Planı baştan başlat',sub:'1. haftaya döner, kayıtların kalır'})}`:'';}});
actions['plan-restart']=()=>confirmSheet('Plan baştan başlasın mı?','1. hafta bugün başlar. Kaldırdığın ağırlıklar ve geçmiş antrenmanların silinmez.','Baştan başlat',()=>{closeAll();commit(()=>{app.state=restartPlan(app.state,today());},'Plan 1. haftadan başladı.',{alarms:true});},'go');
actions['plan-back']=weeks=>{closeAll();const plan=planInfo(app.state,today());hide(weekNote(plan));commit(()=>{app.state=stepBack(app.state,today(),Number(weeks));},()=>`Plan ${planInfo(app.state,today()).week+1}. haftadan devam ediyor.`,{undo:true});};
const installPlan=()=>commit(()=>{
  const s=app.state,old=new Set(s.programs.map(p=>p.id)),next=installComebackPlan({...s,programs:[],events:s.events.filter(e=>!old.has(e.programId))},uid,today());
  validateState(next,new Set(byId.keys()));app.state=next;
},'Plan kuruldu: Salı, Perşembe, Cuma, Pazar.',{alarms:true,undo:true});
actions['plan-install']=()=>{const n=app.state.programs.length;if(n)confirmSheet('Plan kurulsun mu?',`Şu anki ${n} programının yerine geçer. Yaptığın antrenmanların kaydı kalır.`,'Planı kur',installPlan,'go');else installPlan();};
/** Notes on the home screen that were answered stay hidden. */
export const weekNote=plan=>`week-${plan.cycle}-${plan.weekStart}`;
const hidden=()=>{try{return JSON.parse(localStorage.getItem('tempo.dismissed'))||[];}catch{return [];}};
export const isHidden=key=>hidden().includes(key);
function hide(key){try{localStorage.setItem('tempo.dismissed',JSON.stringify([...hidden(),key].slice(-40)));}catch{/* yalnızca bu açılışta gizlenmez */}}
actions.dismiss=key=>{hide(key);app.render();};

/* ---------- Program ayrıntısı ve düzenleme ---------- */
const moveRow=(e,sub)=>`<button type="button" class="move" ${act('exercise',e.id)}>${thumb(e.id)}<span class="txt"><b>${esc(nameOf(e.id))}</b><small>${sub}</small></span>${icon('chevron-right','go')}</button>`;
export const prescription=e=>`${e.sets} × ${esc(e.reps)}${e.rest?`, ${e.rest} sn dinlenme`:''}`;
actions.program=id=>openSheet({title:app.state.programs.find(p=>p.id===id)?.name||'Program',
  view:()=>{const p=app.state.programs.find(x=>x.id===id);if(!p)return '';const items=exercisesOn(p,today()),r=programRating({...p,exercises:items},exById);
    return `<p class="lead-text">${daysText(p)}. ${setCount(items)} set, yaklaşık ${estimateMinutes(items)} dakika, bitirince +${r.xp} XP.</p>${items.map(e=>moveRow(e,prescription(e))).join('')}`;},
  foot:()=>`${iconButton('trash-2','program-delete','Programı sil',id)}${button('Düzenle','program-edit',{arg:id,ico:'pencil'})}${button('Başla','workout',{arg:id,tone:'go',ico:'play'})}`});
actions['program-delete']=id=>confirmSheet('Program silinsin mi?','Takvimdeki günleri de kalkar. Yaptığın antrenmanların kaydı kalır.','Sil',()=>{closeAll();commit(s=>{s.programs=s.programs.filter(p=>p.id!==id);s.events=s.events.filter(e=>e.programId!==id);},'Program silindi.',{alarms:true,undo:true});});

let draft=null;
const newItem=id=>{const e=exById(id);return e?.group==='Kardiyo'?{id,sets:1,reps:'15 dk',rest:0}:/plank|hold|sit$/.test(id)?{id,sets:3,reps:'20–30 sn',rest:45}:{id,sets:3,reps:'10–12',rest:e?.equipment==='Barbell'?90:60};};
actions['program-new']=arg=>editProgram(null,arg?[arg]:[]);
actions['program-edit']=id=>editProgram(app.state.programs.find(p=>p.id===id));
function editProgram(program,ids=[]){
  draft={program,name:program?.name||'',time:program?.time||'18:00',days:program?[...program.days]:[],notify:program?.notify!==false,items:program?structuredClone(exercisesOn(program,today())):ids.map(newItem)};
  openSheet({title:program?'Programı düzenle':'Yeni program',view:programForm,foot:()=>`${button('Hareket ekle','pick-open',{ico:'plus'})}<button type="submit" form="program-form" class="btn go">${icon('check')}<span>Kaydet</span></button>`});
}
const programForm=()=>`<form id="program-form" data-form="program">
  ${field('Program adı',`<input name="name" maxlength="80" required value="${esc(draft.name)}" placeholder="Örneğin Göğüs ve triseps" data-input="draft" data-arg="name">`)}
  <div class="field"><span>Günler</span><div class="days">${MONDAY_FIRST.map(d=>`<label><input type="checkbox" data-change="draft-day" data-arg="${d}" ${draft.days.includes(d)?'checked':''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div></div>
  ${field('Saat',`<input type="time" required value="${draft.time}" data-input="draft" data-arg="time">`)}
  ${draft.program&&isComeback(draft.program)?'<p class="tip">Hareket ekleyip çıkarman kalan bütün haftalara işler. Set ve tekrar değişikliği yalnızca bu haftayı etkiler.</p>':''}
  <div class="head"><h3>Hareketler</h3><small>${draft.items.length?`${setCount(draft.items)} set, ${estimateMinutes(draft.items)} dakika`:''}</small></div>
  ${draft.items.map((e,i)=>`<div class="draft"><div class="draft-top"><b>${esc(nameOf(e.id))}</b>${iconButton('arrow-up','draft-up',`${nameOf(e.id)} yukarı taşı`,i,i?'small':'small off')}${iconButton('x','draft-remove',`${nameOf(e.id)} çıkar`,i,'small')}</div>
    <div class="draft-set"><label><small>Set</small><input inputmode="numeric" value="${e.sets}" data-input="draft-item" data-arg="${i}:sets"></label><label><small>Tekrar</small><input maxlength="20" value="${esc(e.reps)}" data-input="draft-item" data-arg="${i}:reps"></label><label><small>Dinlenme (sn)</small><input inputmode="numeric" value="${e.rest}" data-input="draft-item" data-arg="${i}:rest"></label></div></div>`).join('')||empty('Hareket yok','Alttaki “Hareket ekle” ile listeden seç.')}</form>`;
inputs.draft=(value,key)=>{draft[key]=value;};
inputs['draft-day']=(_,d,el)=>{draft.days=el.checked?[...draft.days,Number(d)]:draft.days.filter(x=>x!==Number(d));};
inputs['draft-item']=(value,arg)=>{const [i,key]=arg.split(':');draft.items[i][key]=key==='reps'?value:Number(value.replace(',','.'));};
actions['draft-remove']=i=>{draft.items.splice(Number(i),1);refreshSheet();};
actions['draft-up']=i=>{const n=Number(i);if(!n)return;[draft.items[n-1],draft.items[n]]=[draft.items[n],draft.items[n-1]];refreshSheet();};
forms.program=()=>{
  if(!draft.items.length){toast('En az bir hareket ekle.');return;}
  const bad=draft.items.find(e=>!Number.isInteger(e.sets)||e.sets<1||e.sets>10||!Number.isInteger(e.rest)||e.rest<0||e.rest>600||!e.reps.trim());
  if(bad){toast(`${nameOf(bad.id)}: set 1–10, dinlenme 0–600 saniye olmalı.`);return;}
  if(!draft.name.trim()){toast('Program adı yaz.');return;}
  const {program}=draft,values={name:draft.name.trim(),time:draft.time,days:[...draft.days],notify:draft.notify};
  closeAll();
  commit(s=>{
    if(!program)s.programs.push({id:uid(),startDate:today(),...values,exercises:draft.items});
    else s.programs=s.programs.map(p=>p.id!==program.id?p:isComeback(p)?editComeback(p,{...values,exercises:draft.items},today()):{...p,...values,exercises:draft.items});
    validateState(s,new Set(byId.keys()));
  },'Program kaydedildi.',{alarms:true});
  app.view='training';app.tabs.training='program';app.render();
};

/* ---------- Hareket seçici ---------- */
let pick={q:'',group:'Tümü'};
actions['pick-open']=()=>{pick={q:'',group:'Tümü'};openSheet({title:'Hareket ekle',view:()=>`${searchBox('pick-search','Hareket veya ekipman ara',pick.q)}${chips('pick-group',pick.group)}<div id="pick-list">${pickList()}</div>`,foot:()=>`<button type="button" class="btn go wide" data-act="close-sheet"><span>Bitti</span></button>`});};
const pickList=()=>{const list=find(pick.q,pick.group).filter(e=>!draft.items.some(x=>x.id===e.id));return list.slice(0,80).map(e=>`<button type="button" class="move" ${act('pick-add',e.id)}>${thumb(e.id)}<span class="txt"><b>${esc(e.name)}</b><small>${esc(e.group)}, ${esc(e.equipment)}</small></span>${icon('plus','go')}</button>`).join('')||empty('Sonuç yok','Başka bir kelime dene ya da kas grubunu değiştir.');};
inputs['pick-search']=v=>{pick.q=v;document.getElementById('pick-list').innerHTML=pickList();};
actions['pick-group']=g=>{pick.group=g;refreshSheet();};
actions['pick-add']=(id,el)=>{draft.items.push(newItem(id));el.remove();toast(`${nameOf(id)} eklendi.`);};
const searchBox=(name,placeholder,value)=>`<label class="search">${icon('search')}<input type="search" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(value)}" data-input="${name}" autocomplete="off" enterkeyhint="search"></label>`;
const chips=(name,current,list=GROUPS)=>`<div class="chips">${list.map(g=>`<button type="button" class="chip ${g===current?'on':''}" aria-pressed="${g===current}" ${act(name,g)}>${g}</button>`).join('')}</div>`;
export {searchBox,chips};

/* ---------- Plan önerisi ---------- */
let offer=null;
const suggested=()=>recommendPlan({...app.state.profile,trainingDays:trainingDays(app.state)},offer.variant);
actions.suggest=()=>{
  const p=app.state.profile;if(![p.age,p.height,p.weight].every(v=>Number(v)>0)){actions['profile-open']('suggest');toast('Önce yaş, boy ve kilonu gir.');return;}
  offer={variant:0,replace:true};drawOffer();
};
function drawOffer(){try{offer.plan=suggested();}catch(e){toast(e.message);return;}
  openSheet({title:'Plan önerisi',view:offerView,foot:()=>`${button('Başka öner','offer-next',{ico:'refresh-cw'})}${button('Planı kaydet','offer-save',{tone:'go',ico:'check'})}`});}
const offerView=()=>{const {plan}=offer,old=app.state.programs.length;
  return `<p class="lead-text">${esc(plan.summary)}</p><button type="button" class="text" ${act('training-open')}>Hedefi, günleri ya da ekipmanı değiştir</button>
  ${plan.workouts.map(w=>`<details class="fold"><summary><span class="txt"><b>${esc(w.name)}</b><small>${DAY_LONG[w.days[0]]}, ${w.exercises.length} hareket, ${estimateMinutes(w.exercises)} dakika</small></span>${icon('chevron-down')}</summary>${w.exercises.map(e=>moveRow(e,prescription(e))).join('')}</details>`).join('')}
  ${old?`<label class="check"><input type="checkbox" data-change="offer-replace" ${offer.replace?'checked':''}><span>Şu anki ${old} programımın yerine geçsin<small>İşareti kaldırırsan iki plan üst üste biner.</small></span></label>`:''}
  <ul class="notes">${plan.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`;};
inputs['offer-replace']=(_,__,el)=>{offer.replace=el.checked;};
actions['offer-next']=()=>{offer.variant++;try{offer.plan=suggested();}catch(e){toast(e.message);return;}refreshSheet();};
export function refreshOffer(){if(!offer)return;try{offer.plan=suggested();}catch{/* önceki öneri kalır */}}
actions['offer-save']=()=>{
  const {plan,replace}=offer;closeAll();hide('sob');
  commit(s=>{
    const added=plan.workouts.map(w=>({id:uid(),name:w.name,days:w.days,time:w.time,notify:true,startDate:today(),exercises:w.exercises}));
    if(replace){const old=new Set(s.programs.map(p=>p.id));s.events=s.events.filter(e=>!old.has(e.programId));s.programs=added;}else s.programs.push(...added);
    validateState(s,new Set(byId.keys()));
  },'Haftalık planın hazır.',{alarms:true,undo:true});
  go('training','program');
};

/* ---------- Takvim ---------- */
let month=today().slice(0,7),selected=today();
actions['open-day']=d=>{selected=d;month=d.slice(0,7);go('training','calendar');};
actions['cal-day']=d=>{selected=d;app.render();};
actions['cal-move']=n=>{const [y,m]=month.split('-').map(Number),d=new Date(y,m-1+Number(n),1,12);month=dateKey(d).slice(0,7);app.render();};
actions['cal-today']=()=>{selected=today();month=selected.slice(0,7);app.render();};
function calendarTab(state){
  const now=today(),first=`${month}-01`,blank=(weekdayOf(first)+6)%7,count=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
  const days=Array.from({length:count},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`),status=calendarStatus(state,days,now),events=new Set(state.events.filter(e=>!e.programId).map(e=>e.date));
  return `<section class="calendar"><div class="cal-top"><h2>${fmtDate(first,{month:'long',year:'numeric'})}</h2><div>${month!==now.slice(0,7)?`<button type="button" class="text" ${act('cal-today')}>Bugün</button>`:''}${iconButton('chevron-left','cal-move','Önceki ay',-1,'small')}${iconButton('chevron-right','cal-move','Sonraki ay',1,'small')}</div></div>
    <div class="cal-grid">${MONDAY_FIRST.map(d=>`<small>${DAY_SHORT[d]}</small>`).join('')}${'<span></span>'.repeat(blank)}${days.map(d=>{const s=status.get(d);return `<button type="button" class="${s} ${d===selected?'sel':''} ${d===now?'now':''}" ${act('cal-day',d)} aria-label="${fmtDate(d)}, ${MARK[s][1]}" ${d===selected?'aria-current="date"':''}>${Number(d.slice(8))}<i></i>${events.has(d)?'<u></u>':''}</button>`;}).join('')}</div>
    <p class="legend"><span class="done"><i></i>Yapıldı</span><span class="planned"><i></i>Planlı</span><span class="missed"><i></i>Kaçtı</span></p></section>${dayPanel(state,selected,now)}`;
}
const dayTitle=(d,now)=>{const n=daysBetween(now,d);return n>=-1&&n<7?`${nearName(d,now)}, ${fmtDate(d,{day:'numeric',month:'long'})}`:fmtDate(d);};
function dayPanel(state,d,now){
  const agenda=agendaFor(state,d),extra=state.programs.filter(p=>!agenda.some(e=>e.programId===p.id)&&sessionOf(state,d,p).done);
  const rows=[...agenda,...extra.map(p=>({id:`extra-${p.id}`,title:p.name,time:'',programId:p.id,recurring:true}))];
  return `<section class="block">${head(dayTitle(d,now),button('Etkinlik','event-new',{ico:'plus',tone:'soft slim'}))}
    ${rows.map(e=>{const p=state.programs.find(p=>p.id===e.programId);if(!p)return `<div class="line flat"><span class="lead">${icon('calendar-days')}</span><span class="txt"><b>${esc(e.title)}</b><small>${esc(e.time)}</small></span>${iconButton('trash-2','event-delete','Etkinliği sil',e.id,'small')}</div>`;
      const s=sessionOf(state,d,p),time=minutesOf(s),text=s.finished?`${s.done} set${time?`, ${time} dakika`:''}`:s.done?`${s.done} / ${s.total} set`:d<now?'Yapılmadı':`${s.total} set, ${esc(p.time)}`;
      return line({name:'day-workout',arg:`${p.id}|${d}`,lead:`<span class="lead ${s.finished?'ok':''}">${icon(s.finished?'check':'dumbbell')}</span>`,title:esc(e.title),sub:text});}).join('')||`<p class="quiet">${isPlannedRest(state,d)?'Dinlenme günü.':d<now?'Bu gün antrenman yok.':'Bu gün boş.'}</p>`}</section>`;
}
actions['day-workout']=arg=>{
  const [id,d]=arg.split('|'),now=today();
  if(d<=now){actions.workout(id,null,d);return;}
  const p=app.state.programs.find(p=>p.id===id);
  openSheet({title:p.name,view:()=>`<p class="lead-text">${nearName(d,now)} için planlı.</p>${exercisesOn(p,d).map(e=>moveRow(e,prescription(e))).join('')}`,foot:()=>button('Bugün yap','workout',{arg:id,tone:'go',ico:'play',wide:true})});
};
actions['event-new']=()=>openSheet({title:'Takvime ekle',view:()=>`<form id="event-form" data-form="event">${field('Ne yapacaksın?','<input name="title" maxlength="80" required placeholder="Örneğin akşam yürüyüşü">')}
  <div class="pair">${field('Tarih',`<input type="date" name="date" required value="${selected}">`)}${field('Saat','<input type="time" name="time" required value="18:00">')}</div>
  ${field('Bir programı bu güne koy (isteğe bağlı)',`<select name="programId"><option value="">Hayır</option>${options(app.state.programs.map(p=>[p.id,p.name]),'')}</select>`)}</form>`,foot:()=>`<button type="submit" form="event-form" class="btn go wide"><span>Takvime ekle</span></button>`});
forms.event=f=>{const v=Object.fromEntries(f);if(!v.title.trim())return;closeSheet();selected=v.date;month=v.date.slice(0,7);commit(s=>{s.events.push({id:uid(),title:v.title.trim(),date:v.date,time:v.time,programId:v.programId,notify:true});},'Takvime eklendi.',{alarms:true});};
actions['event-delete']=id=>commit(s=>{s.events=s.events.filter(e=>e.id!==id);},'Etkinlik silindi.',{alarms:true,undo:true});

/* ---------- Gelişim ---------- */
let chosen='',showAll=false;
function chart(points,unit,goal=null){
  const w=320,h=120,p=12,all=[...points.map(x=>x.value),...(goal?[goal]:[])],min=Math.min(...all),max=Math.max(...all),span=max-min||1;
  const x=i=>points.length===1?w/2:p+i*(w-2*p)/(points.length-1),y=v=>max===min?h/2:h-p-(v-min)/span*(h-2*p);
  const path=points.map((pt,i)=>`${x(i).toFixed(1)},${y(pt.value).toFixed(1)}`);
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${num(points[0].value,1)} ${unit} ile başladı, son değer ${num(points.at(-1).value,1)} ${unit}">${goal?`<line x1="0" x2="${w}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/>`:''}${points.length>1?`<polygon points="${x(0)},${h} ${path.join(' ')} ${x(points.length-1)},${h}"/><polyline points="${path.join(' ')}"/>`:''}<circle cx="${x(points.length-1)}" cy="${y(points.at(-1).value)}" r="4.5"/></svg>
    <div class="chart-ends"><span>${fmtDate(points[0].date,{day:'numeric',month:'short'})}</span><span>${fmtDate(points.at(-1).date,{day:'numeric',month:'short'})}</span></div>`;
}
function weightBlock(state){
  const {points,perWeek}=weightTrend(state.weights),goal=Number(state.nutrition.goalWeight)||null,last=points.at(-1);
  return `<section class="block">${head('Vücut ağırlığı',button('Kilo gir','weight-open',{ico:'plus',tone:'soft slim'}))}
    ${last?`<p class="big">${num(last.value,1)}<small> kg${goal?`, hedef ${num(goal,1)} kg`:''}</small></p>`:'<p class="quiet">Haftada bir sabah aç karnına tartıl, gidişatı burada gör.</p>'}
    ${points.length>1?chart(points.slice(-30),'kg',goal):''}${perWeek!==null?`<p class="hint">Son haftalarda haftada ${perWeek>0?'+':''}${num(perWeek,2)} kg.</p>`:last?'<p class="hint">Bir hafta sonra tekrar tartıl, haftalık değişimi hesaplayalım.</p>':''}</section>`;
}
actions['weight-open']=()=>openSheet({title:'Kilo gir',view:()=>`<form id="weight-form" data-form="weight">${field('Bugünkü kilon (kg)',`<input name="kg" inputmode="decimal" required value="${esc(String(app.state.profile.weight).replace('.',','))}">`,'Kalori hedefin de buna göre güncellenir.')}</form>`,foot:()=>`<button type="submit" form="weight-form" class="btn go wide"><span>Kaydet</span></button>`});
function progressTab(state){
  const now=today(),week=weekStats(state,now,isAssisted),prev=weekStats(state,addDays(now,-7),isAssisted),groups=setsByGroup(state,now,groupOf),days=workoutDays(state),ids=trainedExercises(state).sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'tr'));
  const top=Math.max(1,...groups.map(g=>Math.max(g.done,g.planned)));
  const first=`<section class="block">${head('Bu hafta')}<div class="trio"><span><b>${week.workouts}${week.planned?`<small> / ${week.planned}</small>`:''}</b>antrenman</span><span><b>${week.sets}</b>set</span><span><b>${num(week.volume/1000,1)}</b>ton kaldırdın</span></div>
    ${prev.sets?`<p class="hint">Geçen hafta ${prev.workouts} antrenman, ${prev.sets} set, ${num(prev.volume/1000,1)} ton.</p>`:''}
    ${groups.length?`<div class="muscles">${groups.map(g=>`<span><small>${g.group}</small><span class="bar"><i class="plan" style="width:${g.planned/top*100}%"></i><i style="width:${g.done/top*100}%"></i></span><small>${g.done}${g.planned>g.done?` / ${g.planned}`:''} set</small></span>`).join('')}</div>`:''}</section>`;
  if(!days.length)return `${first}${weightBlock(state)}${empty('Kayıt yok','Antrenmanda kilo ve tekrar girdikçe gelişimin burada birikir.')}`;
  const id=ids.includes(chosen)?chosen:lastTrained(state,ids);
  return `${first}${weightBlock(state)}${id?exerciseBlock(state,ids,id):''}${historyBlock(state,days)}`;
}
const lastTrained=(state,ids)=>{let best='',date='';for(const id of ids){const d=exerciseHistory(state,id).at(-1)?.date||'';if(d>date){date=d;best=id;}}return best;};
function exerciseBlock(state,ids,id){
  const history=exerciseHistory(state,id),assisted=isAssisted(id),weighted=history.some(x=>x.maxKg>0),unit=weighted?'kg':'tekrar',value=x=>weighted?(assisted?x.minKg:x.maxKg):x.maxReps;
  const best=assisted&&weighted?Math.min(...history.map(value)):Math.max(...history.map(value));
  return `<section class="block">${head('Hareket gelişimi')}<select aria-label="Hareket seç" data-change="progress-pick">${options(ids.map(x=>[x,nameOf(x)]),id)}</select>
    <p class="big">${num(best,1)}<small> ${unit} ${assisted&&weighted?'en az destek':'en iyi'}</small></p>${history.length>1?chart(history.slice(-20).map(x=>({date:x.date,value:value(x)})),unit):'<p class="hint">İkinci antrenmandan sonra grafik çıkar.</p>'}
    <ul class="log">${history.slice(-4).reverse().map(x=>`<li><span>${fmtDate(x.date,{day:'numeric',month:'short'})}</span><span>${x.sets.map(s=>s.kg?`${num(s.kg,1)}×${num(s.reps)}`:num(s.reps)).join('  ')}</span></li>`).join('')}</ul></section>`;
}
inputs['progress-pick']=v=>{chosen=v;app.render();};
function historyBlock(state,days){
  const list=showAll?days:days.slice(0,5);
  return `<section class="block">${head('Geçmiş antrenmanlar')}<ul class="log">${list.map(d=>{const names=d.programs.map(id=>state.programs.find(p=>p.id===id)?.name).filter(Boolean);return `<li><span><b>${names.length?names.map(esc).join(', '):`${d.exercises.length} hareket`}</b><small>${fmtDate(d.date,{day:'numeric',month:'long',weekday:'long'})}</small></span><span>${d.sets} set${d.volume?`<small>${num(d.volume/1000,1)} ton</small>`:''}</span></li>`;}).join('')}</ul>${days.length>5?`<button type="button" class="text" ${act('history-all')}>${showAll?'Daha az göster':`Tümünü göster (${days.length})`}</button>`:''}</section>`;
}
actions['history-all']=()=>{showAll=!showAll;app.render();};

/* ---------- Hareketler ---------- */
let lib={q:'',group:'Tümü',equipment:'',level:'',media:'',more:false,limit:40};
const find=(q,group,{equipment='',level='',media=''}={})=>{const words=fold(q).split(/\s+/).filter(Boolean),ready=media==='offline'?videoStore.snapshot().ready:null;
  return exercises.filter(e=>(group==='Tümü'||e.group===group)&&(!equipment||e.equipment===equipment)&&(!level||e.level===level)&&(!media||media==='video'&&hasVideo(e.id)||media==='offline'&&ready.has(e.id))&&words.every(w=>fold(`${e.name} ${e.group} ${e.equipment}`).includes(w)));};
function libraryTab(){
  const extra=[lib.equipment,lib.level,lib.media].filter(Boolean).length;
  return `<div class="search-row">${searchBox('lib-search','Hareket veya ekipman ara',lib.q)}${iconButton('sliders-horizontal','lib-filter','Diğer filtreler','',lib.more||extra?'on':'')}</div>${chips('lib-group',lib.group)}
    ${lib.more?`<div class="filters">${field('Ekipman',`<select data-change="lib" data-arg="equipment">${options([['','Tümü'],...[...new Set(exercises.map(e=>e.equipment))].sort((a,b)=>a.localeCompare(b,'tr')).map(v=>[v,v])],lib.equipment)}</select>`)}${field('Seviye',`<select data-change="lib" data-arg="level">${options([['','Tümü'],['Başlangıç','Başlangıç'],['Orta','Orta'],['İleri','İleri']],lib.level)}</select>`)}${field('Video',`<select data-change="lib" data-arg="media">${options([['','Tümü'],['video','Videosu olanlar'],['offline','İndirilmiş olanlar']],lib.media)}</select>`)}</div>`:''}
    <div id="lib-list">${libraryList()}</div>`;
}
const libraryList=()=>{const list=find(lib.q,lib.group,lib);return `${downloadHint()}<p class="count">${list.length} hareket</p>${list.slice(0,lib.limit).map(e=>moveRow(e,`${esc(e.equipment)}, ${LEVEL_TEXT[e.level]}`)).join('')||empty('Sonuç yok','Aramayı kısalt ya da filtreleri kaldır.')}${list.length>lib.limit?button(`${Math.min(40,list.length-lib.limit)} hareket daha göster`,'lib-more',{wide:true}):''}`;};
function downloadHint(){
  const todo=missingVideos(app.state.programs.flatMap(p=>p.exercises.map(e=>e.id))),s=videoStore.snapshot();
  if(!s.checked||!todo.length||lib.q||lib.group!=='Tümü')return '';
  return `<div class="makeup"><span>Programındaki ${todo.length} hareketin videosu internetsiz açılmıyor.</span>${s.busy?'<span class="quiet">İndiriliyor</span>':button(`İndir (${mb(todo.reduce((n,m)=>n+m.bytes,0))})`,'videos-program',{tone:'soft slim'})}</div>`;
}
const relist=()=>{const el=document.getElementById('lib-list');if(el)el.innerHTML=libraryList();};
export const refreshLibrary=()=>{if(app.view==='training'&&app.tabs.training==='library')relist();};
inputs['lib-search']=v=>{lib.q=v;lib.limit=40;relist();};
inputs.lib=(v,key)=>{lib[key]=v;lib.limit=40;app.render();};
actions['lib-group']=g=>{lib.group=g;lib.limit=40;app.render();};
actions['lib-filter']=()=>{lib.more=!lib.more;if(!lib.more)Object.assign(lib,{equipment:'',level:'',media:''});app.render();};
actions['lib-more']=()=>{lib.limit+=40;relist();};
actions['videos-program']=()=>{videoStore.download(app.state.programs.flatMap(p=>p.exercises.map(e=>e.id)));toast('Videolar iniyor, uygulamayı açık tut.');relist();};

export const guide=e=>`${mediaMarkup(e.id)}<ol class="steps">${e.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol><p class="breath">${icon('wind')}<span>${esc(e.breathing)}</span></p>
  <h3>Dikkat et</h3><ul class="notes">${e.tips.map(s=>`<li>${esc(s)}</li>`).join('')}</ul><h3>Sık yapılan hatalar</h3><ul class="notes bad">${e.mistakes.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`;
/** Opening any form guide completes the daily "form" quest. */
export function readGuide(){
  claim('guide','',true);
}
actions.exercise=id=>{const e=exById(id);if(!e)return;openSheet({title:e.name,view:()=>`<p class="lead-text">${esc(e.group)}, ${esc(e.equipment.toLocaleLowerCase('tr'))}, ${LEVEL_TEXT[e.level]}</p>${guide(e)}`,foot:()=>button('Programa ekle','exercise-add',{arg:id,ico:'plus',wide:true}),bind:root=>bindPlayers(root),leave:cleanupPlayers});readGuide();};
actions['exercise-add']=id=>openSheet({title:'Hangi programa?',view:()=>`${app.state.programs.map(p=>{const has=exercisesOn(p,today()).some(e=>e.id===id);return has?`<div class="line flat"><span class="lead ok">${icon('check')}</span><span class="txt"><b>${esc(p.name)}</b><small>Zaten var</small></span></div>`:line({name:'exercise-to',arg:`${p.id}|${id}`,ico:'dumbbell',title:esc(p.name),sub:daysText(p),end:icon('plus','go')});}).join('')}${line({name:'program-new',arg:id,ico:'plus',title:'Yeni program oluştur'})}`});
actions['exercise-to']=arg=>{const [pid,id]=arg.split('|');closeSheet();commit(s=>{s.programs=s.programs.map(p=>{if(p.id!==pid)return p;const items=[...exercisesOn(p,today()),newItem(id)];return isComeback(p)?editComeback(p,{exercises:items},today()):{...p,exercises:items};});},`${nameOf(id)} programa eklendi.`,{undo:true});};

export const trainingView=(state,tab)=>({program:programTab,calendar:calendarTab,progress:progressTab,library:libraryTab}[tab]||programTab)(state);
