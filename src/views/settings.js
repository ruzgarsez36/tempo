// "Ayarlar": profil, alarmlar, videolar, yedek ve güncelleme.
import {icon,esc,num,act,button,iconButton,line,field,options} from '../ui.js';
import {app,actions,inputs,forms,commit,replaceState,openSheet,refreshSheet,closeSheet,closeAll,confirmSheet,toast} from '../app.js';
import {dateKey,fmtDate,DAY_SHORT,MONDAY_FIRST} from '../dates.js';
import {uid,validateState,reminderList,saveBody,saveWeight,emptyState,STORAGE_KEY} from '../store.js';
import {goals,equipmentOptions} from '../recommendations.js';
import {exportCalendar} from '../calendar-export.js';
import {exportBackup} from '../backup.js';
import {getPwaStatus,getInstallHelp,promptInstall,checkForUpdate} from '../pwa.js';
import {videoStore,mediaManifest,missingVideos,mb} from '../exercise-media.js';
import {notifications,enableNotifications,requestExactAlarms,sendTestNotification} from '../notifications.js';
import {exercises} from '../exercises.js';
import {trainingDays} from '../training.js';

const dayNames=days=>MONDAY_FIRST.filter(d=>days.includes(d)).map(d=>DAY_SHORT[d]).join(', ');
export function settingsView(state){
  const p=state.profile,pwa=getPwaStatus(),v=videoStore.snapshot(),days=trainingDays(app.state),own=state.reminders.length;
  return `<section class="stack">${line({name:'profile-open',ico:'user-round',title:esc(p.name||'Profilin'),sub:p.height&&p.weight?`${esc(p.age)} yaş, ${num(p.height)} cm, ${num(p.weight,1)} kg`:'Yaş, boy ve kilonu gir'})}
    ${line({name:'training-open',ico:'dumbbell',title:'Antrenman tercihleri',sub:`${esc(p.goal)}, ${days?dayNames(days):`haftada ${p.daysPerWeek} gün`}`})}
    ${line({name:'food-goal',ico:'target',title:'Kalori hedefi',sub:state.nutrition.goalWeight?`Hedef kilo ${num(state.nutrition.goalWeight,1)} kg`:'Kilo almak ya da vermek için'})}
    ${line({name:'water-open',ico:'droplet',title:'Su hedefi',sub:`Günde ${num(p.waterGoal/1000,2)} litre`})}</section>
  <h3 class="group">Hatırlatmalar</h3><section class="stack">${line({name:'water-alarm',ico:'bell',title:'Su alarmı',sub:'Uygulama kapalıyken de telefonun çalar'})}
    ${line({name:'reminders-open',ico:'clock',title:'Antrenman ve diğer hatırlatmalar',sub:own?`${own} hatırlatma kurulu`:'Takvimine aktar ya da kendin ekle'})}</section>
  <h3 class="group">Uygulama</h3><section class="stack">${line({name:'videos-open',ico:'video',title:'Hareket videoları',sub:v.checked?`${v.ready.size} / ${mediaManifest.length} indirildi`:'Kontrol ediliyor'})}
    ${line({name:'backup-open',ico:'download',title:'Yedek',sub:'Telefon değiştirmeden önce al'})}
    ${line({name:'update',ico:'refresh-cw',title:'Güncelleme',sub:pwa.offlineReady?'İnternetsiz kullanıma hazır':pwa.error?esc(pwa.error):'İnternetsiz kullanım hazırlanıyor'})}
    ${pwa.installed?'':line({name:'install-help',ico:'house',title:'Ana ekrana ekle',sub:'Uygulama gibi aç, internetsiz kullan'})}
    ${line({name:'about',ico:'info',title:'Hakkında ve kaynaklar',sub:'Verilerin yalnızca bu telefonda durur'})}</section>`;
}

/* ---------- Profil ve tercihler ---------- */
let after='';
actions['profile-open']=next=>{after=next||'';const p=app.state.profile,val=k=>esc(String(p[k]??'').replace('.',','));
  openSheet({title:after?'Otomatik oluştur':'Profil',view:()=>`${after?'<p class="lead-text">Önce seni tanıyalım.</p>':''}<form id="profile-form" data-form="profile">${field('Adın',`<input name="name" maxlength="60" value="${esc(p.name)}" autocomplete="given-name">`)}
    <div class="trio-fields">${field('Yaş',`<input name="age" inputmode="numeric" required value="${val('age')}">`)}${field('Boy (cm)',`<input name="height" inputmode="decimal" required value="${val('height')}">`)}${field('Kilo (kg)',`<input name="weight" inputmode="decimal" required value="${val('weight')}">`)}</div></form>`,
    foot:()=>`<button type="submit" form="profile-form" class="btn go wide"><span>${after==='suggest'?'Devam et':'Kaydet'}</span></button>`});};
forms.profile=f=>{
  const v=Object.fromEntries([...f].map(([k,x])=>[k,String(x).trim()]));for(const k of ['age','height','weight'])v[k]=v[k].replace(',','.');
  if(!(Number.isInteger(Number(v.age))&&v.age>=18&&v.age<=100&&v.height>=100&&v.height<=250&&v.weight>=30&&v.weight<=350)){toast('Yaş 18–100, boy 100–250 cm, kilo 30–350 kg aralığında olmalı.');return;}
  closeSheet();const next=after;after='';
  commit(s=>{const changed=Number(v.weight)!==Number(s.profile.weight);s.profile.name=v.name;saveBody(s,v);if(changed)saveWeight(s,dateKey(),Number(v.weight));},next?'':'Profilin kaydedildi.');
  if(next==='suggest')actions['training-open']('suggest');
};
actions['training-open']=next=>{const p=app.state.profile,days=trainingDays(app.state)||{2:[1,4],3:[1,3,5],4:[1,2,4,6],5:[1,2,3,5,6]}[p.daysPerWeek];after=next||'';
  openSheet({title:after?'Otomatik oluştur':'Antrenman tercihleri',view:()=>`<form id="training-form" data-form="training">${field('Hedefin',`<select name="goal">${options(goals.map(g=>[g,g]),p.goal)}</select>`)}
    <div class="field"><span>Hangi günler antrenman yaparsın? (2–5 gün)</span><div class="days">${MONDAY_FIRST.map(d=>`<label><input type="checkbox" name="days" value="${d}" ${days.includes(d)?'checked':''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div></div>
    <div class="pair">${field('Deneyimin',`<select name="experience">${options([['Başlangıç','Yeni başlıyorum'],['Orta','Orta'],['İleri','İleri']],p.experience)}</select>`)}${field('Yoğunluk',`<select name="intensity">${options([['Hafif','Hafif'],['Orta','Orta'],['Yoğun','Yoğun']],p.intensity)}</select>`)}</div>
    <div class="pair">${field('Nerede?',`<select name="equipment">${options(Object.entries(equipmentOptions),p.equipment)}</select>`)}${field('Süre',`<select name="sessionMinutes">${options([[30,'30 dakika'],[45,'45 dakika'],[60,'60 dakika']],p.sessionMinutes)}</select>`)}</div></form>${after?'':'<p class="hint">Otomatik oluştururken kullanılır, kurulu programların değişmez.</p>'}`,
    foot:()=>`<button type="submit" form="training-form" class="btn go wide"><span>${after==='suggest'?'Programı oluştur':'Kaydet'}</span></button>`});};
forms.training=f=>{
  const days=f.getAll('days').map(Number);if(days.length<2||days.length>5){toast('Haftada 2 ile 5 arasında gün seç.');return;}
  closeSheet();const next=after;after='';
  commit(s=>{Object.assign(s.profile,{goal:f.get('goal'),experience:f.get('experience'),intensity:f.get('intensity'),equipment:f.get('equipment'),sessionMinutes:Number(f.get('sessionMinutes')),trainingDays:days,daysPerWeek:days.length});},next?'':'Tercihlerin kaydedildi.');
  if(next==='suggest')actions.suggest();
};
actions['water-open']=()=>openSheet({title:'Su hedefi',view:()=>`<form id="water-form" data-form="water">${field('Günde kaç ml?',`<input name="ml" inputmode="numeric" required value="${app.state.profile.waterGoal}">`,'1 bardak 250 ml. 2.500 ml, 10 bardak eder.')}</form>`,foot:()=>'<button type="submit" form="water-form" class="btn go wide"><span>Kaydet</span></button>'});
forms.water=f=>{const ml=Number(String(f.get('ml')).replace(/[.\s]/g,''));if(!(ml>=500&&ml<=10000)){toast('500 ile 10.000 ml arasında yaz.');return;}closeSheet();commit(s=>{s.profile.waterGoal=Math.round(ml);},`Su hedefin ${num(ml/1000,2)} litre.`);};

/* ---------- Su ---------- */
actions.water=ml=>{
  const day=dateKey(),before=app.state.water[day]||0,next=Math.max(0,Math.min(100000,before+Number(ml))),goal=app.state.profile.waterGoal;if(next===before)return;
  if(Number(ml)>0)try{localStorage.setItem('tempo.lastWater',String(Date.now()));}catch{/* saat gösterilmez */}
  commit(s=>{s.water[day]=next;},before<goal&&next>=goal?'Su hedefin tamam!':'');
};
actions['water-alarm']=()=>openSheet({title:'Su alarmı',view:()=>{const base=new URL('.',location.href).href,web=base.replace(/^https?:/,'webcal:');
  return `<p class="lead-text">Bir sıklık seç, açılan pencerede “Abone Ol”a bas. Her gün o saatlerde telefonuna “Su iç” bildirimi gelir, Tempo kapalı olsa da.</p>
  ${[['su-alarmi-saat-basi.ics','Her saat başı','08.00–22.00, günde 15 kez'],['su-alarmi-2-saatte-bir.ics','2 saatte bir','08.00–22.00, günde 8 kez'],['su-alarmi-3-saatte-bir.ics','3 saatte bir','08.00–20.00, günde 5 kez']].map(([f,t,d])=>`<a class="line" href="${web}${f}"><span class="lead">${icon('bell-plus')}</span><span class="txt"><b>${t}</b><small>${d}</small></span>${icon('chevron-right','go')}</a>`).join('')}
  <h3>Bildirim gelmiyorsa</h3><ul class="notes"><li>iPhone Ayarlar, Bildirimler, Takvim’den bildirimleri ve sesi aç.</li><li>Pencere açılmadıysa bu adresi Safari’ye yapıştır: <b class="copy">${esc(base)}su-alarmi-saat-basi.ics</b></li><li>Kapatmak için Takvim uygulamasında Takvimler’e girip “Tempo Su”yu sil.</li></ul>`;},
  foot:()=>button('Adresi kopyala','copy-alarm',{ico:'copy',wide:true})});
actions['copy-alarm']=async()=>{try{await navigator.clipboard.writeText(`${new URL('.',location.href).href}su-alarmi-saat-basi.ics`);toast('Adres kopyalandı.');}catch{toast('Kopyalanamadı, adresi elle seç.');}};

/* ---------- Diğer hatırlatmalar ---------- */
const describe=r=>r.mode==='hourly'?`Her gün ${String(r.startHour).padStart(2,'0')}.00–${String(r.endHour).padStart(2,'0')}.00, saat başı`:r.mode==='weekly'?`${dayNames(r.days)} ${r.time}`:r.mode==='once'?`${fmtDate(r.date,{day:'numeric',month:'long'})} ${r.time}`:`Her gün ${r.time}`;
actions['reminders-open']=()=>openSheet({title:'Hatırlatmalar',view:()=>{const s=app.state,plans=reminderList(s).filter(r=>r.type==='workout'&&!s.reminders.some(x=>x.id===r.id)),native=notifications.status.native,granted=notifications.status.permission==='granted';
  return `<p class="lead-text">${native?(granted?`${notifications.scheduled} hatırlatma telefonunda kurulu.`:'Bildirimlerin gelmesi için izin ver.'):'iPhone’da uygulama kapalıyken bildirim takvimden gelir. Listeyi hazırla, sonra takvimine aktar.'}</p>${notifications.error?`<p class="tip">${esc(notifications.error)}</p>`:''}
  ${native?(granted?`${button('Deneme bildirimi gönder','notify-test',{wide:true})}${notifications.status.exact==='denied'?button('Tam saatinde çalmasına izin ver','notify-exact',{wide:true}):''}`:button('Bildirim izni ver','notify-enable',{tone:'go',wide:true})):''}
  ${plans.length?`<h3>Antrenmanların</h3>${plans.map(r=>`<div class="line flat"><span class="lead">${icon('dumbbell')}</span><span class="txt"><b>${esc(r.title)}</b><small>${describe(r)}</small></span></div>`).join('')}`:''}
  <h3>Senin eklediklerin</h3>${s.reminders.map(r=>`<div class="line flat"><label class="switch bare"><input type="checkbox" role="switch" data-change="reminder-on" data-arg="${r.id}" ${r.enabled?'checked':''} aria-label="${esc(r.title)}"></label><button type="button" class="txt" ${act('reminder-edit',r.id)}><b>${esc(r.title)}</b><small>${describe(r)}</small></button>${iconButton('trash-2','reminder-delete','Hatırlatmayı sil',r.id,'small')}</div>`).join('')||'<p class="quiet">Henüz yok.</p>'}${button('Hatırlatma ekle','reminder-edit',{ico:'plus',wide:true})}`;},
  foot:()=>notifications.status.native?'':button('Takvime aktar','calendar-export',{tone:'go',ico:'calendar-plus',wide:true})});
actions['calendar-export']=async()=>{
  try{const r=await exportCalendar(reminderList(app.state));if(r.cancelled)return;
    openSheet({title:'Takvime nasıl eklenir?',view:()=>`<ol class="steps"><li>Dosyayı ${r.method==='share'?'paylaşım penceresinden':'indirdiğin yerden'} Mail ile kendine gönder ya da Dosyalar’a kaydet.</li><li>Dosyaya dokun, “Tümünü Ekle”yi seç.</li><li>Programını değiştirirsen eski kayıtları silip yeniden aktar.</li></ol>`});}
  catch(e){toast(e.message);}
};
inputs['reminder-on']=(_,id,el)=>{commit(s=>{s.reminders.find(r=>r.id===id).enabled=el.checked;},'',{alarms:true});};
actions['reminder-delete']=id=>{commit(s=>{s.reminders=s.reminders.filter(r=>r.id!==id);},'Hatırlatma silindi.',{alarms:true,undo:true});refreshSheet();};
let editing=null;
actions['reminder-edit']=id=>{const r=app.state.reminders.find(x=>x.id===id);editing=r?structuredClone(r):{id:'',title:'',type:'custom',enabled:true,mode:'daily',time:'09:00',days:[1,2,3,4,5],date:dateKey(),startHour:8,endHour:22};
  openSheet({title:r?'Hatırlatmayı düzenle':'Yeni hatırlatma',view:()=>`<form id="reminder-form" data-form="reminder">${field('Ne hatırlatalım?',`<input name="title" maxlength="100" required value="${esc(editing.title)}" placeholder="Örneğin vitaminlerini al" data-input="reminder" data-arg="title">`)}
    ${field('Ne sıklıkla?',`<select name="mode" data-change="reminder-mode">${options([['daily','Her gün'],['weekly','Haftanın belli günleri'],['hourly','Her saat başı'],['once','Bir kez']],editing.mode)}</select>`)}
    ${editing.mode==='hourly'?`<div class="pair">${field('İlk saat',`<input name="startHour" inputmode="numeric" required value="${editing.startHour}">`)}${field('Son saat',`<input name="endHour" inputmode="numeric" required value="${editing.endHour}">`)}</div>`:field('Saat',`<input type="time" name="time" required value="${editing.time}">`)}
    ${editing.mode==='once'?field('Tarih',`<input type="date" name="date" required value="${editing.date||dateKey()}">`):''}
    ${editing.mode==='weekly'?`<div class="days">${MONDAY_FIRST.map(d=>`<label><input type="checkbox" name="days" value="${d}" ${editing.days.includes(d)?'checked':''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div>`:''}</form>`,
    foot:()=>'<button type="submit" form="reminder-form" class="btn go wide"><span>Kaydet</span></button>'});};
inputs.reminder=(v,k)=>{editing[k]=v;};
inputs['reminder-mode']=v=>{editing.mode=v;refreshSheet();};
forms.reminder=f=>{
  const v={...editing,title:String(f.get('title')).trim(),mode:f.get('mode'),time:f.get('time')||editing.time,date:f.get('date')||'',days:f.has('days')?f.getAll('days').map(Number):editing.mode==='weekly'?[]:editing.days,startHour:f.has('startHour')?Number(f.get('startHour')):editing.startHour,endHour:f.has('endHour')?Number(f.get('endHour')):editing.endHour};
  if(!v.title){toast('Hatırlatma metnini yaz.');return;}
  if(v.mode==='hourly'&&(![v.startHour,v.endHour].every(n=>Number.isInteger(n)&&n>=0&&n<=23)||v.startHour>v.endHour)){toast('Saatler 0–23 arasında olmalı, son saat ilk saatten önce olamaz.');return;}
  if(v.mode==='weekly'&&!v.days.length){toast('En az bir gün seç.');return;}
  if(v.mode==='once'&&new Date(`${v.date}T${v.time}`)<=new Date()){toast('Gelecekte bir zaman seç.');return;}
  closeSheet();commit(s=>{if(v.id)s.reminders=s.reminders.map(x=>x.id===v.id?v:x);else s.reminders.push({...v,id:uid()});},'Hatırlatma kaydedildi.',{alarms:true});refreshSheet();
};
const guarded=fn=>async()=>{try{await fn();}catch(e){toast(e.message);}refreshSheet();};
actions['notify-enable']=guarded(async()=>{notifications.status=await enableNotifications();app.afterSave();toast(notifications.status.permission==='granted'?'Bildirimler açık.':'İzin verilmedi.');});
actions['notify-test']=guarded(async()=>{const r=await sendTestNotification();toast(r.scheduled?'5 saniye sonra bir bildirim gelecek.':'Bildirim kurulamadı, izinleri kontrol et.');});
actions['notify-exact']=guarded(async()=>{await requestExactAlarms();app.afterSave();});

/* ---------- Videolar ---------- */
actions['videos-open']=()=>openSheet({id:'videos',title:'Hareket videoları',view:videosView});
function videosView(){
  const s=videoStore.snapshot(),total=mediaManifest.reduce((n,m)=>n+m.bytes,0),have=mediaManifest.filter(m=>s.ready.has(m.exerciseId)).reduce((n,m)=>n+m.bytes,0),mine=missingVideos(app.state.programs.flatMap(p=>p.exercises.map(e=>e.id)));
  return `<p class="lead-text">İndirdiğin videolar internetsiz oynar. Fotoğraflı gösterimler zaten uygulamanın içinde.</p><p class="big">${s.ready.size}<small> / ${mediaManifest.length} video, ${mb(have)}</small></p><span class="bar"><i style="width:${s.busy&&s.total?s.received/s.total*100:have/total*100}%"></i></span>
    ${s.busy?`<p class="hint">İndiriliyor, uygulamayı açık tut. ${mb(s.received)} / ${mb(s.total)}</p>${button('Durdur','videos-stop',{wide:true})}`:`${mine.length?button(`Programımdaki ${mine.length} videoyu indir (${mb(mine.reduce((n,m)=>n+m.bytes,0))})`,'videos-mine',{tone:'go',wide:true}):''}${s.ready.size<mediaManifest.length?button(`Hepsini indir (${mb(total-have)})`,'videos-all',{wide:true}):''}${s.ready.size?button('İndirilenleri sil','videos-delete',{tone:'text',wide:true}):''}`}
    ${s.error?`<p class="tip">${esc(s.error)}</p>`:''}`;
}
actions['videos-mine']=()=>videoStore.download(app.state.programs.flatMap(p=>p.exercises.map(e=>e.id)));
actions['videos-all']=()=>videoStore.download();
actions['videos-stop']=()=>videoStore.stop();
actions['videos-delete']=()=>confirmSheet('Videolar silinsin mi?','Yalnızca video dosyaları silinir, kayıtların durur.','Sil',async()=>{try{await videoStore.removeAll();toast('Videolar silindi.');}catch(e){toast(e.message);}refreshSheet();});

/* ---------- Yedek, güncelleme, hakkında ---------- */
actions['backup-open']=()=>openSheet({title:'Yedek',view:()=>`<p class="lead-text">Programların, kayıtların ve seviyen tek dosyada saklanır. Dosyayı iCloud’a ya da kendine gönder.</p>${button('Yedek al','backup-save',{tone:'go',ico:'download',wide:true})}<label class="btn soft wide file">${icon('upload')}<span>Yedekten yükle</span><input type="file" accept="application/json,.json" data-change="backup-load"></label>`});
actions['backup-save']=async()=>{try{const r=await exportBackup(app.state);if(!r.cancelled)toast(r.method==='share'?'Yedek paylaşıldı.':'Yedek indirildi.');}catch(e){toast(e.message);}};
inputs['backup-load']=async(_,__,el)=>{
  const file=el.files[0];el.value='';if(!file)return;if(file.size>5_000_000){toast('Yedek dosyası en fazla 5 MB olabilir.');return;}
  try{const next=validateState(JSON.parse(await file.text()),new Set(exercises.map(e=>e.id)));
    confirmSheet('Yedek yüklensin mi?',`${next.programs.length} program ve ${Object.keys(next.hunter.days).length} günlük kayıt var. Bu telefondaki kayıtların yerine geçer.`,'Yükle',()=>{closeAll();if(replaceState(next)){app.boot();toast('Yedek yüklendi.');}},'go');}
  catch(e){toast(e instanceof SyntaxError?'Bu dosya bir Tempo yedeği değil.':e.message);}
};
// Only offered when the saved data cannot be read. The unreadable copy is kept under another name.
actions['start-over']=()=>confirmSheet('Sıfırdan başlansın mı?','Açılamayan kayıt telefonda ayrı bir yerde saklanır, Tempo boş olarak açılır.','Sıfırdan başla',()=>{
  try{localStorage.setItem(`${STORAGE_KEY}.bozuk`,localStorage.getItem(STORAGE_KEY)||'');}catch{toast('Telefon hafızasında yer yok.');return;}
  if(replaceState(emptyState()))app.boot();
});
actions.update=async()=>{
  toast('Yeni sürüm aranıyor…');const r=await checkForUpdate();
  toast({updating:'Yeni sürüm yükleniyor…',current:'Uygulama güncel.',ready:'Yeni sürüm hazır.'}[r]||'Kontrol edilemedi, internet bağlantını dene.');
};
actions['install-help']=async()=>{if(await promptInstall())return;const h=getInstallHelp();openSheet({title:h.title,view:()=>`<ol class="steps">${h.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`});};
actions.about=()=>openSheet({title:'Hakkında',view:()=>`<p class="lead-text">Hesap yok, reklam yok. Profilin, programların ve kayıtların yalnızca bu telefonda durur.</p>
  <h3>Hareket görselleri</h3><p>${mediaManifest.length} video wger katkıcılarından, CC BY-SA 4.0 lisansıyla. Fotoğraflı gösterimler free-exercise-db veri setinden. <a href="media-credits.html" target="_blank" rel="noopener">Tüm atıflar</a></p>
  <h3>Antrenman bilgisi</h3><p>Plan şablonları genel ilkelere dayanır: <a href="https://pubmed.ncbi.nlm.nih.gov/41843416/" target="_blank" rel="noopener">ACSM 2026</a>, <a href="https://pubmed.ncbi.nlm.nih.gov/35291645/" target="_blank" rel="noopener">haftalık set sayısı derlemesi (2022)</a>, <a href="https://www.acefitness.org/resources/everyone/exercise-library/" target="_blank" rel="noopener">ACE hareket kütüphanesi</a>.</p>
  <h3>Sağlık</h3><p>Tempo genel bilgi verir, muayenenin yerini tutmaz. Ağrı hissedersen hareketi bırak. Bir rahatsızlığın ya da sakatlığın varsa başlamadan önce doktoruna sor.</p>
  <p class="hint">İkonlar Lucide, yazı tipi Saira. <a href="licenses.txt" target="_blank" rel="noopener">Lisanslar</a></p>`});
