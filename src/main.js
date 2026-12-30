// Entry point: loads the saved state, draws the frame around the five sections and reacts to the outside world.
import './style.css';
import {Capacitor} from '@capacitor/core';
import {App} from '@capacitor/app';
import {icon,esc,button,segments} from './ui.js';
import {app,actions,start,persist,settle,listen,remember,recall,swap,toast,closeSheet,sheetOpen,topSheet,refreshSheet,go} from './app.js';
import {STORAGE_KEY,readState,upgradeState,reminderList} from './store.js';
import {dateKey,fmtDate} from './dates.js';
import {syncWeeks} from './comeback.js';
import {programRating} from './difficulty.js';
import {setProgramRater,levelInfo,totalXp,freePoints} from './hunter.js';
import {stageForLevel,fighterImage} from './fighter-stages.js';
import {notifications,syncNotifications} from './notifications.js';
import {videoStore} from './exercise-media.js';
import {setupPwa,getPwaStatus,applyPwaUpdate,checkForUpdate} from './pwa.js';
import {homeView} from './views/home.js';
import {trainingView,TRAINING_TABS,exById,refreshLibrary,resetDayPick} from './views/training.js';
import {foodView,FOOD_TABS,resetDay} from './views/food.js';
import {heroView} from './views/hero.js';
import {settingsView} from './views/settings.js';
import {onVisible} from './workout.js';
import './quests.js';

const VIEWS={
  home:{name:'Bugün',ico:'house',view:(s,_,today)=>homeView(s,today)},
  training:{name:'Antrenman',ico:'dumbbell',tabs:TRAINING_TABS,view:trainingView},
  food:{name:'Beslenme',ico:'utensils',tabs:FOOD_TABS,view:foodView},
  hero:{name:'Karakter',ico:'user-round',view:(s,_,today)=>heroView(s,today)},
  settings:{name:'Ayarlar',ico:'settings-2',view:settingsView},
};
const $=s=>document.querySelector(s);
setProgramRater(p=>programRating(p,exById));

/* ---- drawing ---- */
let drawn='';
app.render=()=>{
  if(!VIEWS[app.view])app.view='home';
  const v=VIEWS[app.view],today=dateKey();
  if(v.tabs&&!v.tabs.some(([id])=>id===app.tabs[app.view]))app.tabs[app.view]=v.tabs[0][0];
  const tab=app.tabs[app.view],key=`${app.view}/${tab}`,keep=key===drawn;drawn=key;
  swap($('#top'),`<div class="top-row"><h1>${v.name}</h1>${app.view==='home'?`<span>${fmtDate(today,{day:'numeric',month:'long',weekday:'long'})}</span>`:''}${getPwaStatus().updateAvailable?`<button type="button" class="btn slim soft" data-act="reload">${icon('refresh-cw')}<span>Yenile</span></button>`:''}</div>${v.tabs?segments(v.tabs,tab,'tab'):''}`,keep);
  swap($('#page'),`${app.state.loadError?`<section class="note"><b>Kayıtların açılamadı</b><p>${esc(app.state.loadError)}</p><div>${button('Yedekten yükle','backup-open',{tone:'go'})}${button('Sıfırdan başla','start-over')}</div></section>`:''}${v.view(app.state,tab,today)}`,keep);
  $('#nav').innerHTML=Object.entries(VIEWS).map(([id,x])=>`<button type="button" class="${id===app.view?'on':''}" data-act="nav" data-arg="${id}" ${id===app.view?'aria-current="page"':''}>${icon(x.ico)}<span>${x.name}</span>${id==='hero'&&freePoints(app.state.hunter)?'<i></i>':''}</button>`).join('');
  document.body.dataset.view=app.view;remember();
};
// A second tap on the current section returns to its first page and to the top.
actions.nav=id=>{const same=id===app.view;resetDayPick();go(id,same&&VIEWS[id].tabs?VIEWS[id].tabs[0][0]:undefined);};
actions.tab=id=>go(app.view,id);

app.levelUp=(from,to)=>{
  const stage=stageForLevel(to),fresh=stageForLevel(from).id!==stage.id,points=(to-from)*3,back=document.activeElement,el=document.createElement('div');
  el.className='levelup';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',`Seviye ${to}`);
  el.innerHTML=`<div class="frame">${fresh?`<img src="${fighterImage(app.state.hunter.style,to)}" alt="" width="150" height="225">`:''}<p>Yeni seviye</p><strong>${to}</strong><p>${fresh?`${stage.name} görünümü açıldı. `:''}${points} yetenek puanı kazandın, Karakter ekranında dağıtabilirsin.</p><button type="button" class="btn go wide"><span>Devam</span></button></div>`;
  document.querySelector('.levelup')?.remove();document.body.append(el);
  const next=el.querySelector('button'),close=()=>{el.remove();back?.isConnected&&back.focus?.({preventScroll:true});};
  next.onclick=close;next.focus({preventScroll:true});
  el.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')close();if(e.key==='Tab')e.preventDefault();};
  try{navigator.vibrate?.([60,40,120]);}catch{/* no vibration */}
};

/* ---- alarms on native builds ---- */
app.afterSave=async()=>{
  if(app.state.loadError)return;
  try{const r=await syncNotifications(reminderList(app.state));notifications.status=r;notifications.scheduled=r.scheduled;notifications.error='';}
  catch(e){notifications.error=e.message;notifications.scheduled=0;}
};

/* ---- start, new day ---- */
let day='';
app.boot=()=>{
  day=dateKey();resetDay();resetDayPick();
  if(app.state.loadError){app.render();return;}
  const before=JSON.stringify(app.state),level=levelInfo(totalXp(app.state.hunter)).level;
  upgradeState(app.state,day);syncWeeks(app.state,day);
  const paid=settle(true);
  if(JSON.stringify(app.state)!==before)persist();
  app.render();app.afterSave();
  if(paid?.earned)toast(paid.past?`Geçen günlerin ödülleri de eklendi  +${paid.earned} XP`:`Hoş geldin  +${paid.earned} XP`);
  const now=levelInfo(totalXp(app.state.hunter)).level;if(now>level)app.levelUp(level,now);
};
const newDay=()=>{if(dateKey()!==day&&!sheetOpen())app.boot();};
setInterval(()=>{if(!document.hidden)newDay();},30000);

/* ---- update: reload on its own only when nothing is open ---- */
let hiddenAt=0;
actions.reload=()=>{if(!applyPwaUpdate())location.reload();};
async function wake(){
  onVisible();newDay();if(app.view==='home'&&!sheetOpen())app.render();
  const away=hiddenAt?Date.now()-hiddenAt:0;
  await checkForUpdate({apply:false});
  if(getPwaStatus().updateAvailable&&away>30000&&!sheetOpen()&&!document.hidden)applyPwaUpdate();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else wake();});
let shown='';
window.addEventListener('tempo:pwa-status',({detail:s})=>{const next=JSON.stringify([s.updateAvailable,s.offlineReady,s.error,s.installed]);if(next===shown)return;shown=next;if(!sheetOpen())app.render();else app.dirty=true;});
window.addEventListener('tempo:media-status',()=>{if(topSheet()?.id==='videos'){refreshSheet();app.dirty=true;}else if(!sheetOpen()&&app.view==='settings')app.render();else refreshLibrary();});
// Another open tab saved something: show that instead of overwriting it later.
window.addEventListener('storage',e=>{if(e.key!==STORAGE_KEY||!e.newValue)return;const next=readState();if(next.loadError)return;start(next);app.render();refreshSheet();});

/* ---- on-screen keyboard: keep sheets above it ---- */
const vv=window.visualViewport;
if(vv){
  const root=document.documentElement;
  const fit=()=>{const full=root.clientHeight,open=full-vv.height>120;
    root.style.setProperty('--keyboard',open?`${Math.max(0,Math.round(full-vv.height-vv.offsetTop))}px`:'0px');root.style.setProperty('--room',open?`${Math.round(vv.height)}px`:'100%');document.body.classList.toggle('typing',open);};
  vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);
}

if(Capacitor.isNativePlatform()){
  App.addListener('appStateChange',({isActive})=>{if(isActive)wake();});
  App.addListener('backButton',()=>{if(sheetOpen())closeSheet();else if(app.view!=='home')go('home');else App.minimizeApp();});
}

// The last save of the old version stays on the phone untouched, in case this one ever misreads something.
try{const raw=localStorage.getItem(STORAGE_KEY);if(raw&&!localStorage.getItem(`${STORAGE_KEY}.eski`))localStorage.setItem(`${STORAGE_KEY}.eski`,raw);}catch{/* full storage */}
if(location.search)history.replaceState(null,'',location.pathname);
start(readState());recall();listen();app.boot();
navigator.storage?.persist?.().catch(()=>{});
setupPwa();videoStore.refresh();
