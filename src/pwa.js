// Offline worker, updates and home-screen installation. Talks to the worker written by build.mjs.
const isAppleMobile=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const isStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const browser=typeof window!=='undefined';       // tests import the settings screen without one
const status={offlineReady:false,installed:browser&&isStandalone(),updateAvailable:false,error:''};
let started=false,registration=null,installPrompt=null,reloading=false;
/** Version of the page that is running right now; a worker with the same version belongs to it. */
const pageVersion=browser&&document.querySelector('meta[name="tempo-version"]')?.content||'';

export const getPwaStatus=()=>({...status});
function publish(patch){Object.assign(status,patch);window.dispatchEvent(new CustomEvent('tempo:pwa-status',{detail:getPwaStatus()}));}
export const getInstallHelp=()=>({title:'Ana ekrana ekle',steps:isAppleMobile()
  ?['Bu sayfayı Safari’de aç.','Paylaş düğmesine dokun. Görünmüyorsa önce “Daha Fazla”ya dokun.','Listeyi kaydırıp “Ana Ekrana Ekle”yi seç, sonra “Ekle”ye dokun.','Ana ekrandaki Tempo simgesinden aç.']
  :['Tarayıcının menüsünü aç.','“Ana ekrana ekle” ya da “Uygulamayı yükle”yi seç.','Ana ekrandaki Tempo simgesinden aç.']});
/** Chrome and Android can show their own dialog. Returns false when only the written steps help. */
export async function promptInstall(){
  if(!installPrompt)return false;const prompt=installPrompt;installPrompt=null;
  await prompt.prompt();return true;
}

/** Asks a worker for its version and whether every file is stored. */
const ask=worker=>new Promise(resolve=>{
  if(!worker){resolve({});return;}
  const channel=new MessageChannel(),timer=setTimeout(()=>resolve({}),5000);
  channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data||{});};
  worker.postMessage({type:'TEMPO_CACHE_STATUS'},[channel.port2]);
});
async function readiness(){
  const {offlineReady,version}=await ask(registration?.active||navigator.serviceWorker.controller);
  publish({offlineReady:offlineReady===true,...(offlineReady?{error:''}:{})});return version;
}
/** A waiting worker of this very version takes over silently. A different one means that a newer app is ready. */
async function consider(){
  const worker=registration?.waiting;if(!worker)return;
  const {version}=await ask(worker);
  if(version&&version===pageVersion){worker.postMessage({type:'TEMPO_SKIP_WAITING'});return;}
  if(registration.waiting===worker)publish({updateAvailable:true});
}
function watch(worker){
  worker?.addEventListener('statechange',()=>{
    if(worker.state==='installed')consider();
    if(worker.state==='activated')readiness();
    if(worker.state==='redundant'&&!status.offlineReady)publish({error:'İnternetsiz kullanım hazırlanamadı. İnternet varken tekrar aç.'});
  });
}
export async function setupPwa(){
  if(started)return;started=true;
  window.addEventListener('online',()=>registration?.update().catch(()=>{}));
  window.addEventListener('appinstalled',()=>{installPrompt=null;publish({installed:true});});
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
  if(!('serviceWorker' in navigator)||!window.isSecureContext){publish({error:'Bu tarayıcıda internetsiz kullanım yok.'});return;}
  try{
    registration=await navigator.serviceWorker.register('sw.js',{scope:'./',updateViaCache:'none'});
    watch(registration.installing);
    registration.addEventListener('updatefound',()=>watch(registration.installing));
    navigator.serviceWorker.addEventListener('controllerchange',()=>{publish({updateAvailable:false});readiness();});
    await consider();
    // This page came from the network and is newer than its worker: fetch the matching one now instead of at some later visit.
    if(registration.active&&await readiness()!==pageVersion)registration.update().catch(()=>{});
  }catch{publish({error:'İnternetsiz kullanım hazırlanamadı. İnternet varken tekrar aç.'});}
}
/** Starts the waiting version and reloads once it is in charge. False when nothing is waiting. */
export function applyPwaUpdate(){
  if(!registration?.waiting||reloading)return reloading;
  reloading=true;
  navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
  registration.waiting.postMessage({type:'TEMPO_SKIP_WAITING'});
  setTimeout(()=>{reloading=false;},8000);
  return true;
}
/** 'updating' (reloads by itself) | 'ready' | 'current' | 'error' */
export async function checkForUpdate({apply=true}={}){
  if(!registration)return 'error';
  try{
    if(!registration.waiting){
      await registration.update();const worker=registration.installing;
      if(worker)await new Promise(resolve=>{const done=()=>{if(worker.state!=='installing')resolve();};worker.addEventListener('statechange',done);done();setTimeout(resolve,30000);});
    }
    await consider();
    if(!status.updateAvailable)return 'current';
    return apply&&applyPwaUpdate()?'updating':'ready';
  }catch{return 'error';}
}
