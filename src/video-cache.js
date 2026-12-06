// Media has a separate cache: an interrupted pack never breaks the offline app.
export const VIDEO_CACHE = 'tempo-exercise-videos-v1';
export const hex = buffer => [...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');

export async function verifyVideo(buffer, media) {
  if (buffer.byteLength !== media.bytes || hex(await crypto.subtle.digest('SHA-256',buffer)) !== media.sha256)
    throw new Error('Video eksik veya bozuk geldi. Bağlantıyı kontrol edip tekrar dene.');
}

export function createVideoCache({manifest,storage=globalThis.caches,fetcher=globalThis.fetch,notify=()=>{}}) {
  const ready=new Set(),pending=new Map();
  const status={busy:false,error:'',current:'',received:0,total:0,checked:false};
  let controller;
  const emit=()=>notify({...status,ready:new Set(ready)});
  const cachedMatches=(r,m)=>r?.status===200 && r.headers.get('x-tempo-sha256')===m.sha256 && Number(r.headers.get('content-length'))===m.bytes;
  async function refresh(){
    try {
      if(!storage)throw new Error('Bu tarayıcı video indirmeyi desteklemiyor. Safari ile aç.');
      const cache=await storage.open(VIDEO_CACHE);
      for(const m of manifest){const r=await cache.match(m.url);cachedMatches(r,m)?ready.add(m.exerciseId):ready.delete(m.exerciseId);}
      status.checked=true;emit();
    }catch(e){status.error=e.message;emit();}
    return new Set(ready);
  }
  async function get(id,{signal,onProgress=()=>{}}={}){
    const m=manifest.find(x=>x.exerciseId===id);if(!m)throw new Error('Bu hareket için video henüz yok.');
    if(pending.has(id))return (await pending.get(id)).clone();
    const task=(async()=>{
      if(!storage)throw new Error('Video indirme için Safari ile aç.');
      const cache=await storage.open(VIDEO_CACHE),saved=await cache.match(m.url);
      if(cachedMatches(saved,m)){ready.add(id);emit();return saved;}
      ready.delete(id);emit();
      const response=await fetcher(m.url,{cache:'no-store',signal,credentials:'same-origin'});
      if(response.status!==200||response.redirected||!(response.headers.get('content-type')||'').includes('video/mp4'))
        throw new Error('Video indirilemedi. Bağlantıyı kontrol et; gerekirse uygulamaya yeniden giriş yap.');
      let buffer;
      if(response.body?.getReader){
        const reader=response.body.getReader(),chunks=[];let n=0;
        try {while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>m.bytes)throw new Error('Video dosyası beklenen boyutta değil.');chunks.push(value);onProgress(n,m.bytes);}}
        catch(e){await reader.cancel().catch(()=>{});throw e;}
        const bytes=new Uint8Array(n);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}buffer=bytes.buffer;
      } else buffer=await response.arrayBuffer();
      await verifyVideo(buffer,m);
      if(signal?.aborted)throw new DOMException('İndirme durduruldu.','AbortError');
      const complete=new Response(buffer,{headers:{'content-type':'video/mp4','content-length':String(m.bytes),'x-tempo-sha256':m.sha256}});
      try {await cache.put(m.url,complete.clone());}catch(e){if(e.name==='QuotaExceededError')throw new Error('Telefon hafızasında yer kalmadı. Alan açıp indirmeye devam et.');throw e;}
      ready.add(id);emit();return complete;
    })();
    pending.set(id,task);
    try{return (await task).clone();}finally{pending.delete(id);}
  }
  async function download(ids=manifest.map(m=>m.exerciseId)){
    if(status.busy)return;
    status.busy=true;status.error='';status.received=0;status.total=0;controller=new AbortController();emit();
    try {
      await refresh();
      const todo=manifest.filter(m=>ids.includes(m.exerciseId)&&!ready.has(m.exerciseId));
      status.total=todo.reduce((n,m)=>n+m.bytes,0);let finished=0;
      // Sequential fetching is deliberate: bounded memory and reliable quota handling on iPhone.
      for(const m of todo){if(controller.signal.aborted)break;status.current=m.exerciseId;emit();await get(m.exerciseId,{signal:controller.signal,onProgress:n=>{status.received=finished+n;emit();}});finished+=m.bytes;status.received=finished;emit();}
    }catch(e){status.error=e.name==='AbortError'?'İndirme durduruldu. İnen videolar saklandı.':e.message;}
    finally{status.busy=false;status.current='';emit();}
  }
  function stop(){controller?.abort();}
  async function removeAll(){
    if(status.busy||pending.size)throw new Error('Önce devam eden indirmeyi durdur.');
    await storage.delete(VIDEO_CACHE);ready.clear();status.error='';status.received=0;status.total=0;emit();
  }
  return {get,refresh,download,stop,removeAll,snapshot:()=>({...status,ready:new Set(ready)})};
}
