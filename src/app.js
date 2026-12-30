// App core: saved state, navigation, sheets, toasts and one click/input/submit handler for the whole page.
import {esc,icon} from './ui.js';
import {writeState,reminderList} from './store.js';
import {dateKey} from './dates.js';
import {settleToday,settlePast,levelInfo,totalXp} from './hunter.js';
import {buildNotifications} from './schedule.js';

export const actions={},inputs={},forms={};
export const app={
  state:null,view:'home',tabs:{training:'program',food:'today'},
  dirty:false,render(){},afterSave(){},levelUp(){},
};
const $=s=>document.querySelector(s);
let saved=null;
export function start(state){app.state=state;saved=structuredClone(state);}

/* ---- saving ---- */
export function persist(){
  if(app.state.loadError){toast('Mevcut kayıt korunuyor. Önce geçerli yedeğini yükle.');return false;}
  try{writeState(app.state);saved=structuredClone(app.state);return true;}
  catch{app.state=structuredClone(saved);toast('Telefon hafızasına kaydedilemedi. Yer açıp tekrar dene.');return false;}
}
/** Pays rewards that need no button: opening the app, a finished workout, a full water goal, planned rest days. */
export function settle(full=false){
  const today=dateKey(),h=app.state.hunter;if(app.state.loadError||today<h.latestDay)return null;
  const newDay=h.latestDay!==today,past=newDay||full?settlePast(app.state,today):null,now=settleToday(app.state,today);
  return now&&{earned:now.earned+(past?.earned||0),past:past?.earned||0,before:past?.before??now.before,after:now.after,gates:now.gates+(past?.gates||0),newDay};
}
/**
 * Applies a change, pays automatic rewards, saves and redraws. `change` may throw an Error with a readable message.
 * Options: undo adds "Geri al" to the message; alarms re-checks reminders; quiet skips the redraw.
 */
export function commit(change,message='',{undo=false,alarms=false,quiet=false}={}){
  const before=structuredClone(app.state);let result;
  try{result=change?.(app.state);if(alarms)buildNotifications(reminderList(app.state));}
  catch(e){app.state=before;toast(e.message);app.render();return false;}
  const paid=settle();
  if(!persist()){app.render();return false;}
  if(quiet)app.dirty=true;else app.render();
  if(alarms)app.afterSave();
  const text=[typeof message==='function'?message(result):message,paid?.earned?`+${paid.earned} XP`:''].filter(Boolean).join('  ');
  if(text)toast(text,undo?()=>{app.state=before;persist();app.render();refreshSheet();}:null);
  const from=levelInfo(totalXp(before.hunter)).level,to=levelInfo(totalXp(app.state.hunter)).level;
  if(to>from)app.levelUp(from,to);
  return result??true;
}
export function replaceState(next){app.state=next;return persist();}

/* ---- navigation ---- */
export function go(view,tab){
  closeAll();app.view=view;if(tab)app.tabs[view]=tab;app.render();window.scrollTo(0,0);
}
export const remember=()=>{try{sessionStorage.setItem('tempo.view',JSON.stringify([app.view,app.tabs]));}catch{/* private mode */}};
export function recall(){try{const v=JSON.parse(sessionStorage.getItem('tempo.view'));if(Array.isArray(v)){app.view=v[0];Object.assign(app.tabs,v[1]);}}catch{/* first start */}}

/** Replaces markup but keeps what the person had open: folded details, sideways scroll and keyboard focus. */
export function swap(root,html,keep=true){
  if(!keep){root.innerHTML=html;return;}
  const el=document.activeElement,data=root.contains(el)?el.dataset:null,q=v=>`"${CSS.escape(v)}"`;
  const key=!data?'':data.act?`[data-act=${q(data.act)}]${data.arg===undefined?'':`[data-arg=${q(data.arg)}]`}`:data.change?`[data-change=${q(data.change)}]${data.arg===undefined?'':`[data-arg=${q(data.arg)}]`}`:'';
  const open=[...root.querySelectorAll('details')].map(d=>d.open),side=[...root.querySelectorAll('.chips')].map(c=>c.scrollLeft);
  root.innerHTML=html;
  root.querySelectorAll('details').forEach((d,i)=>{if(open[i])d.open=true;});
  root.querySelectorAll('.chips').forEach((c,i)=>{if(side[i])c.scrollLeft=side[i];});
  if(key)root.querySelector(key)?.focus({preventScroll:true});
}

/* ---- toast ---- */
let toastTimer;
export function toast(text,undo=null){
  const el=$('#toast');if(!el)return;
  el.innerHTML=`<span>${esc(text)}</span>${undo?'<button type="button">Geri al</button>':''}`;el.classList.add('show');
  if(undo)el.querySelector('button').onclick=()=>{el.classList.remove('show');undo();};
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),undo?6000:Math.min(5200,2200+text.length*28));
}

/* ---- sheets: a small stack, so a sheet opened from another one returns to it ---- */
const stack=[];let returnFocus=null;
export const sheetOpen=()=>stack.length>0;
export const topSheet=()=>stack.at(-1);
/** {id, title, tall (keeps its height while the content changes), view:()=>html, foot:()=>html, tools:()=>html, bind:root=>void, leave:()=>void, full, onClose} */
export function openSheet(sheet){
  if(!stack.length)returnFocus=document.activeElement;
  else stack.at(-1).scroll=$('.sheet-body')?.scrollTop||0;
  stack.at(-1)?.leave?.();stack.push(sheet);drawSheet(true);
}
function drawSheet(focus=false){
  const root=$('#sheets'),s=stack.at(-1);
  if(!s){
    root.innerHTML='';document.body.classList.remove('locked');returnFocus?.focus?.({preventScroll:true});returnFocus=null;
    if(app.dirty){app.dirty=false;app.render();}return;
  }
  document.body.classList.add('locked');
  root.innerHTML=`<div class="scrim" data-act="close-sheet"></div><section class="sheet ${s.full?'full':s.tall?'tall':''}" role="dialog" aria-modal="true" aria-label="${esc(s.title)}" tabindex="-1">
    <header class="sheet-head">${stack.length>1?`<button type="button" class="iconbtn" data-act="close-sheet" aria-label="Geri">${icon('chevron-left')}</button>`:''}<h2>${esc(s.title)}</h2>${s.tools?.()||''}<button type="button" class="iconbtn" data-act="${s.full||stack.length===1?'close-sheet':'close-all'}" aria-label="Kapat">${icon('x')}</button></header>
    <div class="sheet-body"></div><footer class="sheet-foot"></footer></section>`;
  fillSheet();$('.sheet-body').scrollTop=s.scroll||0;
  if(focus)$('.sheet').focus({preventScroll:true});
  if(!s.full)dragToClose(root.querySelector('.sheet'));
}
function fillSheet(){
  const s=stack.at(-1),body=$('.sheet-body'),foot=$('.sheet-foot');
  swap(body,s.view());swap(foot,s.foot?.()||'');foot.hidden=!foot.innerHTML;s.bind?.(body);
}
/** Redraws the open sheet in place and keeps its scroll position. */
export function refreshSheet(){if(!stack.length)return;const y=$('.sheet-body').scrollTop;stack.at(-1).leave?.();fillSheet();$('.sheet-body').scrollTop=y;}
export function closeSheet(){
  const s=stack.at(-1);if(!s||s.onClose?.()===false)return;
  s.leave?.();stack.pop();drawSheet();
}
export function closeAll(){while(stack.length){const s=stack.pop();s.leave?.();}if($('#sheets')?.innerHTML)drawSheet();}
export function confirmSheet(title,text,label,fn,tone='danger'){
  openSheet({title,view:()=>`<p>${esc(text)}</p>`,foot:()=>`<button type="button" class="btn soft" data-act="close-sheet"><span>Vazgeç</span></button><button type="button" class="btn ${tone}" id="confirm-yes"><span>${esc(label)}</span></button>`,
    bind:()=>{$('#confirm-yes').onclick=()=>{closeSheet();fn();};}});
}
function dragToClose(sheet){
  const bar=sheet.querySelector('.sheet-head');let from=null,y=0;
  bar.addEventListener('touchstart',e=>{if(e.target.closest('button'))return;from=e.touches[0].clientY;sheet.style.transition='none';},{passive:true});
  bar.addEventListener('touchmove',e=>{if(from===null)return;y=Math.max(0,e.touches[0].clientY-from);sheet.style.transform=`translateY(${y}px)`;},{passive:true});
  bar.addEventListener('touchend',()=>{if(from===null)return;from=null;sheet.style.transition='';sheet.style.transform='';if(y>90)closeSheet();y=0;});
}
actions['close-sheet']=()=>closeSheet();
actions['close-all']=()=>closeAll();
actions.go=arg=>{const [view,tab]=arg.split('/');go(view,tab);};

/* ---- one listener per event type ---- */
export function listen(){
  document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el||el.disabled)return;if(el.tagName==='A')e.preventDefault();actions[el.dataset.act]?.(el.dataset.arg,el);});
  for(const type of ['input','change'])document.addEventListener(type,e=>{const name=e.target.dataset?.[type];if(name)inputs[name]?.(e.target.value,e.target.dataset.arg,e.target);});
  document.addEventListener('submit',e=>{const name=e.target.dataset?.form;if(!name)return;e.preventDefault();forms[name]?.(new FormData(e.target),e.target);});
  document.addEventListener('touchstart',()=>{},{passive:true});      // iOS shows pressed states only with a touch listener
  document.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.type==='search'){e.target.blur();return;}      // "Ara" closes the keyboard, results are already there
    const sheet=$('.sheet');if(!sheet)return;
    if(e.key==='Escape'){closeSheet();return;}
    if(e.key!=='Tab')return;
    const f=[...sheet.querySelectorAll('button,input,select,textarea,a[href],summary,video')].filter(el=>!el.disabled&&el.offsetParent!==null),first=f[0],last=f.at(-1);
    if(e.shiftKey&&(document.activeElement===first||document.activeElement===sheet)){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===sheet)){e.preventDefault();first?.focus();}
  });
}
