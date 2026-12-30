// Hareket görselleri: indirilebilir gerçek videolar, uygulamanın içindeki gösterimler ve küçük resimler.
import {mediaManifest} from './media-manifest.js';
import {animManifest} from './anim-manifest.js';
import {createVideoCache} from './video-cache.js';
import {exercises} from './exercises.js';
import {esc,icon} from './ui.js';
export {mediaManifest};
export const mb=n=>`${(n/1000000).toLocaleString('tr-TR',{maximumFractionDigits:1})} MB`;
const videos=new Map(mediaManifest.map(m=>[m.exerciseId,m])),byId=new Map(exercises.map(e=>[e.id,e]));
export const hasVideo=id=>videos.has(id);
export const videoStore=createVideoCache({manifest:mediaManifest,notify:()=>globalThis.window?.dispatchEvent(new Event('tempo:media-status'))});
/** Manifest entries of these exercises that are not on the device yet. */
export const missingVideos=ids=>{const {ready}=videoStore.snapshot();return [...new Set(ids)].map(id=>videos.get(id)).filter(m=>m&&!ready.has(m.exerciseId));};
const GROUP_ICON={Kardiyo:'footprints','Karın':'activity'};
/** Small still picture for lists; an icon when the exercise has no picture. */
export function thumb(id){
  const m=videos.get(id),file=m?m.poster.split('/').at(-1).replace(/\.jpg$/,''):animManifest[id]?id:'';
  return file?`<span class="thumb"><img src="media/thumb/${file}.webp" alt="" loading="lazy" decoding="async" width="84" height="56">${m?`<i>${icon('play')}</i>`:''}</span>`:`<span class="thumb none">${icon(GROUP_ICON[byId.get(id)?.group]||'dumbbell')}</span>`;
}
export function mediaMarkup(id){
  const m=videos.get(id),name=byId.get(id)?.name||id;
  if(m){const ready=videoStore.snapshot().ready.has(id);
    return `<figure class="media" data-media-id="${esc(id)}"><div class="stage"><video playsinline muted loop preload="none" poster="${m.poster}" aria-label="${esc(name)} videosu"></video><button type="button" class="play" aria-label="Videoyu oynat">${icon('play')}</button></div>
      <figcaption role="status">${ready?'İndirildi, internetsiz oynar.':`İlk açılışta ${mb(m.bytes)} iner, sonra internetsiz oynar.`}</figcaption>
      <div class="segments speed" hidden><button type="button" class="on" data-speed="1">Normal</button><button type="button" data-speed="0.5">Yavaş</button></div>
      <small class="credit">Video: ${esc(m.author)}, <a href="${m.source}" target="_blank" rel="noopener">wger</a>, <a href="${m.licenseUrl}" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Boyutu küçültüldü, sesi kaldırıldı.</small></figure>`;}
  const a=animManifest[id];
  if(a)return `<figure class="media"><div class="stage photo"><img src="${a.file}" alt="${esc(name)}: başlangıç ve bitiş pozisyonu" width="420" height="280" decoding="async"></div></figure>`;
  return `<p class="tip">Bu hareketin görseli henüz yok, aşağıdaki adımları izle. İnternetin varsa <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} nasıl yapılır`)}" target="_blank" rel="noopener">videosunu ara</a>.</p>`;
}
const urls=new Set();
export function cleanupPlayers(){
  document.querySelectorAll('.media video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();});
  for(const url of urls)URL.revokeObjectURL(url);urls.clear();
}
export function bindPlayers(root){
  const box=root.querySelector('.media[data-media-id]');if(!box)return;
  const id=box.dataset.mediaId,v=box.querySelector('video'),play=box.querySelector('.play'),note=box.querySelector('figcaption'),speed=box.querySelector('.speed');
  const load=async()=>{
    play.disabled=true;play.classList.add('busy');note.textContent='Video hazırlanıyor…';
    try{
      const response=await videoStore.get(id,{onProgress:(n,total)=>{if(box.isConnected)note.textContent=`İndiriliyor, %${Math.round(n/total*100)}`;}});
      const blob=await response.blob();if(!box.isConnected)return;
      // A local Blob supplies seeking and byte ranges without a network request on iOS.
      const url=URL.createObjectURL(blob);urls.add(url);v.src=url;play.hidden=true;speed.hidden=false;note.textContent='';
      await v.play().catch(()=>{play.hidden=false;});
    }catch(e){note.textContent=navigator.onLine?e.message:'Bu video henüz inmedi. İnternet varken bir kez aç.';}
    finally{play.disabled=false;play.classList.remove('busy');}
  };
  play.onclick=()=>v.src?v.play().then(()=>{play.hidden=true;}).catch(()=>{}):load();
  v.onclick=()=>{if(!v.src)return;if(v.paused){v.play();play.hidden=true;}else{v.pause();play.hidden=false;}};
  v.onerror=()=>{if(v.getAttribute('src'))note.textContent='Video oynatılamadı, tekrar dene.';play.hidden=false;};
  speed.onclick=e=>{const b=e.target.closest('[data-speed]');if(!b)return;v.playbackRate=Number(b.dataset.speed);speed.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));};
  if(videoStore.snapshot().ready.has(id))load();       // indirilmiş video kendiliğinden başlar
}
