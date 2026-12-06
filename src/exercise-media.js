import {mediaManifest} from './media-manifest.js';
import {exercises} from './exercises.js';
import {animManifest} from './anim-manifest.js';
import {createVideoCache} from './video-cache.js';
export {mediaManifest};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const mb=n=>`${(n/1000000).toLocaleString('tr-TR',{maximumFractionDigits:1})} MB`;
export const mediaFor=id=>mediaManifest.find(m=>m.exerciseId===id);
const urls=new Set();
export const videoStore=createVideoCache({manifest:mediaManifest,notify:()=>window.dispatchEvent(new Event('tempo:media-status'))});
export function cleanupPlayers(){
  document.querySelectorAll('.exercise-video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();});
  for(const url of urls)URL.revokeObjectURL(url);urls.clear();
}
export function mediaMarkup(id){
  const m=mediaFor(id);
  if(!m&&animManifest[id]){const a=animManifest[id],name=exercises.find(e=>e.id===id)?.name||id;
    return `<div class="exercise-anim"><img src="${a.file}" alt="${esc(name)} hareketinin başlangıç ve bitiş pozisyonu" width="420" loading="lazy"><p class="video-message">Hareket animasyonu · başlangıç ↔ bitiş · çevrimdışı çalışır</p></div>`;}
  if(!m){const name=exercises.find(e=>e.id===id)?.name||id,q=encodeURIComponent(`${name} nasıl yapılır`);
    return `<div class="media-unavailable"><strong>Bu hareketin videosu</strong><p>İnternet varken videolu anlatımı YouTube’da izle. Türkçe form rehberi aşağıda; çevrimdışı okuyabilirsin.</p><a class="button primary full" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">▶ Videoyu YouTube’da izle</a></div>`;}
  return `<section class="exercise-media" data-media-id="${esc(id)}"><div class="video-stage"><video class="exercise-video" controls playsinline preload="none" poster="${m.poster}" aria-label="${esc(m.title)} hareket gösterimi"></video><button class="button primary video-load" type="button">${videoStore.snapshot().ready.has(id)?'Videoyu oynat':'İndir ve oynat'} · ${mb(m.bytes)}</button></div><p class="video-message" role="status">Gerçek çekim · ${Math.round(m.duration)} sn · ${videoStore.snapshot().ready.has(id)?'Cihazında kayıtlı':'Bir kez indir, internetsiz izle'}</p><div class="video-controls"><label>Oynatma hızı<select data-video-speed><option value="0.5">0,5× · Yavaş</option><option value="0.75">0,75×</option><option value="1" selected>1× · Normal</option></select></label><label class="check-line"><input data-video-loop type="checkbox">Tekrarla</label></div><details class="video-credit"><summary>Video kaynağı ve kullanım izni</summary><p>${esc(m.author)} · wger · <a href="${m.licenseUrl}" target="_blank" rel="noopener">CC BY-SA 4.0</a></p><p>Çözünürlük ve dosya boyutu azaltıldı; ses kaldırıldı. Video ve önizleme aynı lisansla paylaşılır.</p><a href="${m.source}" target="_blank" rel="noopener">Özgün video</a> · <a href="media-credits.html" target="_blank" rel="noopener">Tüm atıflar ve lisans</a><p>Bu gösterim kaydı, formunun kişisel değerlendirmesi değildir. Hareketi aşağıdaki adımlarla birlikte incele.</p></details></section>`;
}
export function bindPlayers(root=document){
  root.querySelectorAll('.exercise-media').forEach(box=>{
    if(box.dataset.bound)return;box.dataset.bound='true';
    const id=box.dataset.mediaId,v=box.querySelector('video'),button=box.querySelector('.video-load'),message=box.querySelector('.video-message');
    box.querySelector('[data-video-speed]').onchange=e=>v.playbackRate=Number(e.target.value);
    box.querySelector('[data-video-loop]').onchange=e=>v.loop=e.target.checked;
    v.onerror=()=>{message.textContent='Video bu tarayıcıda oynatılamadı. Safari ile tekrar aç.';button.hidden=false;button.disabled=false;};
    button.onclick=async()=>{
      button.disabled=true;message.textContent='Video hazırlanıyor…';
      try {
        const response=await videoStore.get(id,{onProgress:(n,total)=>{if(box.isConnected)message.textContent=`İndiriliyor · %${Math.round(n/total*100)}`;}});
        const blob=await response.blob();if(!box.isConnected)return;
        // A local Blob supplies seeking and byte ranges without a network request on iOS.
        const url=URL.createObjectURL(blob);urls.add(url);v.src=url;v.playbackRate=Number(box.querySelector('[data-video-speed]').value);
        button.hidden=true;message.textContent='Cihazında kayıtlı · İnternetsiz izlenebilir';
        document.querySelectorAll('.exercise-video').forEach(other=>{if(other!==v)other.pause();});
        try{await v.play();}catch{message.textContent='Video hazır. Oynat düğmesine dokun.';}
      }catch(e){message.textContent=navigator.onLine?e.message:'Bu video henüz indirilmedi. İnternet varken indirip daha sonra çevrimdışı izle.';button.disabled=false;}
    };
  });
}
export function downloadsMarkup(){const s=videoStore.snapshot(),bytes=mediaManifest.reduce((n,m)=>n+m.bytes,0);return `<section class="card media-pack"><div class="media-pack-heading"><div><p class="eyebrow">HAREKETİ İZLE, FORMU ÖĞREN</p><h2>Gerçek video kütüphanesi</h2><p>${mediaManifest.length} hareketin gerçek çekimi · ${mb(bytes)}</p></div><span class="video-pack-icon" aria-hidden="true">▶</span></div><div data-download-status role="status"></div><progress data-download-progress value="0" max="${bytes}" aria-label="Video indirme ilerlemesi"></progress><div class="media-pack-actions"><button class="button primary" data-download-all>Videoların tamamını indir</button><button class="button secondary" data-download-programs>Programımdaki videoları indir</button><button class="button secondary" data-stop-download hidden>İndirmeyi durdur</button><button class="text-button" data-delete-videos>İndirilen videoları kaldır</button></div><p class="field-note">İndirme sırasında uygulamayı açık tut. Yarıda kalırsa aynı düğmeyle devam edebilirsin. İnternetsizken yalnızca indirilmiş videolar oynar. Safari verilerini silersen videoları yeniden indirmen gerekir.</p><p data-download-error class="error-text" role="status"></p></section>`;}
export function refreshDownloadUI(){
  const s=videoStore.snapshot(),el=document.querySelector('[data-download-status]');if(!el)return;
  const bytes=mediaManifest.filter(m=>s.ready.has(m.exerciseId)).reduce((n,m)=>n+m.bytes,0),total=mediaManifest.reduce((n,m)=>n+m.bytes,0);
  el.textContent=s.checked?`${s.ready.size} / ${mediaManifest.length} video cihazında · ${mb(bytes)}${s.busy?' · İndiriliyor…':''}`:'İndirilen videolar kontrol ediliyor…';
  const progress=document.querySelector('[data-download-progress]');progress.max=s.busy?s.total||total:total;progress.value=s.busy?s.received:bytes;
  document.querySelector('[data-download-error]').textContent=s.error;
  document.querySelector('[data-stop-download]').hidden=!s.busy;
  document.querySelector('[data-download-all]').disabled=s.busy||s.ready.size===mediaManifest.length;
  document.querySelector('[data-download-all]').textContent=s.ready.size===mediaManifest.length?'Tüm videolar indirildi':s.ready.size?'Eksik videoları indir':'Videoların tamamını indir';
  document.querySelector('[data-download-programs]').disabled=s.busy;
  document.querySelector('[data-delete-videos]').disabled=s.busy||!s.ready.size;
  document.querySelectorAll('[data-video-badge]').forEach(b=>{b.textContent=s.ready.has(b.dataset.videoBadge)?'İndirildi · Çevrimdışı':'Gerçek video';});
}
window.addEventListener('tempo:media-status',refreshDownloadUI);
window.addEventListener('pageshow',()=>videoStore.refresh());
