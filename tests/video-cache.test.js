import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createVideoCache,verifyVideo,VIDEO_CACHE} from '../src/video-cache.js';
import {mediaManifest} from '../src/media-manifest.js';
import {exercises} from '../src/exercises.js';
function fakeStorage(){const items=new Map();return {items,async open(){return {async match(url){return items.get(url)?.clone();},async put(url,r){items.set(url,r.clone());}};},async delete(name){assert.equal(name,VIDEO_CACHE);items.clear();return true;}};}
const bytes=new TextEncoder().encode('test-video');
const hash=createHash('sha256').update(bytes).digest('hex');
const manifest=['a','b'].map(exerciseId=>({exerciseId,url:`/media/${exerciseId}.mp4`,bytes:bytes.length,sha256:hash}));
const response=()=>new Response(bytes,{headers:{'content-type':'video/mp4'}});
test('every video references a real exercise and verified local fast-start MP4 and poster',async()=>{
  const ids=new Set(exercises.map(e=>e.id));assert.ok(mediaManifest.length>=80);assert.equal(new Set(mediaManifest.map(m=>m.exerciseId)).size,mediaManifest.length);
  for(const m of mediaManifest){assert.ok(ids.has(m.exerciseId),m.exerciseId);assert.equal(m.license,'CC BY-SA 4.0');assert.ok(m.author&&m.source&&m.sourceRecord);
    const data=await readFile(new URL('../public/'+m.url,import.meta.url));assert.equal(data.length,m.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),m.sha256);
    assert.equal(data.toString('ascii',4,8),'ftyp');assert.ok(data.indexOf('moov')<data.indexOf('mdat'),m.exerciseId+' must support immediate playback');
    assert.ok((await readFile(new URL('../public/'+m.poster,import.meta.url))).length>1000);
  }
});
test('cached full video survives reopening without a network request',async()=>{
  const storage=fakeStorage();let requests=0;const first=createVideoCache({manifest,storage,fetcher:async()=>{requests++;return response();}});await first.get('a');assert.equal(requests,1);
  const reopened=createVideoCache({manifest,storage,fetcher:async()=>{throw Error('offline');}});await reopened.refresh();assert.ok(reopened.snapshot().ready.has('a'));
  assert.deepEqual(new Uint8Array(await (await reopened.get('a')).arrayBuffer()),bytes);await assert.rejects(reopened.get('b'),/offline/);assert.equal(reopened.snapshot().ready.size,1);
});
test('HTML login, corrupt files and partial responses are not marked downloaded',async()=>{
  for(const bad of [new Response('<html>Sign in</html>',{headers:{'content-type':'text/html'}}),new Response(bytes,{status:206,headers:{'content-type':'video/mp4'}}),new Response(new Uint8Array(bytes.length),{headers:{'content-type':'video/mp4'}})]){
    const storage=fakeStorage(),store=createVideoCache({manifest,storage,fetcher:async()=>bad});await assert.rejects(store.get('a'));assert.equal(store.snapshot().ready.size,0);assert.equal(storage.items.size,0);
  }
});
test('interrupted pack resumes missing files and preserves completed videos',async()=>{
  const storage=fakeStorage(),requested=[];let fail=true;const store=createVideoCache({manifest,storage,fetcher:async url=>{requested.push(url);if(url.endsWith('b.mp4')&&fail)throw new DOMException('stopped','AbortError');return response();}});
  await store.download();assert.equal(store.snapshot().ready.size,1);assert.match(store.snapshot().error,/durduruldu/);fail=false;await store.download();assert.equal(store.snapshot().ready.size,2);assert.equal(requested.filter(x=>x.endsWith('a.mp4')).length,1);assert.equal(store.snapshot().error,'');assert.equal(store.snapshot().busy,false);
});
test('quota failure does not claim readiness and removal touches only video cache',async()=>{
  const storage=fakeStorage();storage.open=async()=>({match:async()=>undefined,put:async()=>{throw new DOMException('full','QuotaExceededError');}});const store=createVideoCache({manifest,storage,fetcher:async()=>response()});await store.download();assert.equal(store.snapshot().ready.size,0);assert.match(store.snapshot().error,/hafızasında yer/);await store.removeAll();assert.equal(store.snapshot().ready.size,0);
});
test('evicted video is detected and can be downloaded again',async()=>{
  const storage=fakeStorage(),store=createVideoCache({manifest,storage,fetcher:async()=>response()});await store.download();storage.items.delete(manifest[0].url);await store.refresh();assert.equal(store.snapshot().ready.size,1);await store.download();assert.equal(store.snapshot().ready.size,2);
});
test('wrong length fails integrity verification',async()=>{await assert.rejects(verifyVideo(new ArrayBuffer(3),manifest[0]),/eksik veya bozuk/);});
test('every animation points to a real file and a real exercise',async()=>{
  const {animManifest}=await import('../src/anim-manifest.js');const {exercises}=await import('../src/exercises.js');
  const ids=new Set(exercises.map(e=>e.id));
  for(const [id,a] of Object.entries(animManifest)){assert.ok(ids.has(id),id);assert.ok((await readFile(new URL('../public/'+a.file,import.meta.url))).length>2000,id);}
});
