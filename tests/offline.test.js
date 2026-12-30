// The offline worker decides whether the app opens at all, so its rules are checked with stand-in caches and network.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const template=readFileSync(new URL('../src/sw.template.js',import.meta.url),'utf8'),ROOT='https://tempo.test/app/';
function world(network){
  const stores=new Map(),online={value:true},asked=[];
  const store=name=>{if(!stores.has(name))stores.set(name,new Map());const m=stores.get(name);return {match:async k=>m.get(typeof k==='string'?k:k.url)?.clone(),put:async(k,v)=>{m.set(typeof k==='string'?k:k.url,v);},keys:async()=>[...m.keys()].map(url=>({url}))};};
  const caches={open:async n=>store(n),keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n)};
  const fetch=async r=>{const url=typeof r==='string'?r:r.url;asked.push(url.replace(ROOT,''));if(!online.value)throw new TypeError('offline');const body=network[url.replace(ROOT,'')||'index.html'];return body===undefined?new Response('',{status:404}):new Response(body,{headers:{'content-type':'text/html','content-encoding':'gzip'}});};
  const install=(version,files)=>{
    const on={},self={registration:{scope:ROOT},location:new URL(ROOT),navigator:{get onLine(){return online.value;}},clients:{claim:async()=>{}},skipWaiting(){self.skipped=true;},addEventListener:(t,f)=>{on[t]=f;}};
    vm.runInNewContext(template.replace('__VERSION__',version).replace('/*__ASSETS__*/{}',JSON.stringify(files)),{self,caches,fetch,URL,Request,Response,Headers,Set,AbortController,setTimeout,clearTimeout,Promise,Object,Error});
    const run=async(type,event={})=>{let p;on[type]({waitUntil:x=>{p=x;},respondWith:x=>{p=x;},...event});return p;};
    return {self,run,open:async path=>{const r=await run('fetch',{request:{method:'GET',mode:'navigate',url:ROOT+path}});return r.text();},file:path=>run('fetch',{request:{method:'GET',mode:'no-cors',url:ROOT+path}})};
  };
  return {stores,online,asked,install};
}
const page='<meta name="tempo-app-shell">';
test('an update copies unchanged files, downloads the rest and then drops the old version',async()=>{
  const net={'index.html':page+'1','a.js':'a','b.js':'b'},w=world(net),v1=w.install('one',{'index.html':'h1','a.js':'ha','b.js':'hb'});
  await v1.run('install');await v1.run('activate');assert.deepEqual([...w.stores.keys()],['tempo-pwa-one']);assert.equal(w.asked.length,3);
  net['index.html']=page+'2';net['b.js']='b2';w.asked.length=0;
  const v2=w.install('two',{'index.html':'h2','a.js':'ha','b.js':'hb2'});await v2.run('install');assert.deepEqual(w.asked.sort(),['b.js','index.html']);
  assert.ok(w.stores.has('tempo-pwa-one'));await v2.run('activate');assert.deepEqual([...w.stores.keys()],['tempo-pwa-two']);
  assert.equal(await (await v2.file('a.js')).text(),'a');assert.equal(await (await v2.file('b.js')).text(),'b2');
  assert.equal((await v2.file('b.js')).headers.get('content-encoding'),null);
});
test('without a connection the saved page opens; with one the newest page does',async()=>{
  const net={'index.html':page+'1'},w=world(net),v=w.install('one',{'index.html':'h'});await v.run('install');
  net['index.html']=page+'2';assert.equal(await v.open(''),page+'2');assert.equal(await v.open('?saved'),page+'1');
  w.online.value=false;assert.equal(await v.open(''),page+'1');
});
test('a missing file or a foreign page stops the install and keeps the working version',async()=>{
  const net={'index.html':page},w=world(net);
  await assert.rejects(w.install('one',{'index.html':'h','gone.js':'x'}).run('install'));
  net['index.html']='<h1>Wi-Fi sign-in</h1>';await assert.rejects(w.install('two',{'index.html':'h2'}).run('install'));
});
