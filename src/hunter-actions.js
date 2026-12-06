import {recordFact,claimQuest,questsFor,sideQuest,levelInfo,totalXp,spendPoint,HUNTER_STYLES,titlesFor} from './hunter.js';
import {dateKey} from './store.js';
import {FIGHTER_STAGES,stageForLevel,fighterFor} from './fighter-stages.js';
import {hunterAvatar} from './hunter-art.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function reward(ctx,fn){const r=ctx.save(fn);if(!r)return;ctx.closeModal();
  if(r.after>r.before){ctx.openModal('Seviye yükseldi',`<div class="levelup-panel"><p class="eyebrow">UYANIŞ TAMAMLANDI</p><strong class="levelup-number">${r.after}</strong><h3>Bir sonraki seviyeye ulaştın.</h3><p>Bu görevden +${r.earned} XP kazandın.${r.bossDefeated?' Haftalık kapı ödülü de dahil.':''}</p><p class="levelup-points">+${(r.after-r.before)*3} yetenek puanı${stageForLevel(r.after).id!==stageForLevel(r.before).id?` · Yeni görünüm: ${stageForLevel(r.after).name}`:''}</p><button class="button primary full" id="levelup-character">Karakterimi geliştir</button></div>`);$('#levelup-character').onclick=()=>ctx.go('character');}
  else ctx.toast(r.bossDefeated?`Kapı temizlendi! +${r.earned} XP kazandın.`:`Görev tamamlandı · +${r.earned} XP`);
}
const finish=(ctx,fact,note='')=>reward(ctx,s=>{recordFact(s.hunter,dateKey(),fact,note);return claimQuest(s,dateKey(),fact==='rest'?'main':fact);});
export function guideRewardMarkup(state){const q=questsFor(state,dateKey()).find(q=>q.id==='guide');return `<button class="button secondary full guide-quest-button" id="hunter-guide-read" ${q.claimed||q.blocked?'disabled':''}>${q.claimed?'Bugünün rehber ödülü alındı':q.blocked?'Görevler için cihaz tarihini kontrol et':'Rehberi inceledim · +30 XP'}</button>`;}
export function bindGuideReward(ctx){const b=$('#hunter-guide-read');if(b)b.onclick=()=>finish(ctx,'guide');}
export function bindHunter(ctx){
  $$('[data-hunter-help]').forEach(b=>b.onclick=()=>ctx.openModal('Sistem nasıl çalışır?',`<ol class="hunter-help"><li>Günlük görevlerden XP kazan. Ana görev ödülü günde bir kez alınır; antrenman XP’si programının zorluğuna ve çalıştırdığın kas gruplarına göre 80–320 arasındadır, dinlenme 60 XP verir.</li><li>Şınav, squat gibi günlük görevlerin hedefi seviyenle birlikte büyür. Su hedefine ulaşınca su görevinin ödülü açılır.</li><li>Tempo gerçekçidir: düzenli antrenmanla 25. seviye yaklaşık 2–3 ayda, 50. seviye yaklaşık 7 ayda, Pro görünümü yaklaşık 14 ayda gelir. Gereken XP her seviyede artar; ilerleme sonsuza dek sürer.</li><li>Bazı günlerde bir günlük ödül aldıktan sonra yan görev açılır. Bu görevler uygulama içinde görünür.</li><li>Haftada 5 farklı günün ana görevini tamamlayınca kapı temizlenir ve 180 XP kazanırsın. İlk haftanın kalan günleri azsa hedef buna uyarlanır.</li><li>Her seviyede 3 yetenek puanı kazan. Üç karakterin de dört görünümü vardır: 1–24 Noob, 25–49 Beginner, 50–74 Expert, 75–100 Pro. Görünümün 25, 50 ve 75. seviyelerde otomatik değişir; 100’den sonra Pro olarak devam eder.</li><li>Kazanılmış seviyeler silinmez. Ekstra set ve su tüketimi XP kazandırmaz. Oyun puanları gerçek fiziksel ölçüm değildir.</li></ol><div class="info-box">İlerleme çevrimdışı çalışır ve bu cihazda saklanır. Profil bölümünden düzenli yedek al. Başka bir telefona geçerken yedeğini içe aktar.</div>`));
  $$('[data-claim]').forEach(b=>b.onclick=()=>reward(ctx,s=>claimQuest(s,dateKey(),b.dataset.claim)));
  $$('[data-quest-action]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.questAction;
    if(id==='guide'){ctx.go('library');return;}
    if(id==='main'){ctx.go('programs');return;}
    if(id==='hydrate'){ctx.go('today');return;}
    if(id==='drill'){const q=questsFor(ctx.getState(),dateKey()).find(q=>q.id==='drill');
      ctx.openModal(q.name,`<p class="eyebrow">GÜNLÜK GÖREV / +${q.xp} XP</p><p class="side-task-text">${q.drill.target} ${esc(q.drill.unit)}</p><p class="muted">Hedef seviyenle birlikte büyür. Gerekirse setlere böl, formu bozma. Sağlığın elvermiyorsa bugün atla.</p><form id="drill-form"><label class="check-line"><input id="drill-check" type="checkbox" required>Hedefi tamamladım.</label><button class="button primary full" type="submit">Görevi tamamla · +${q.xp} XP</button></form>`);
      $('#drill-form').onsubmit=e=>{e.preventDefault();finish(ctx,'drill');};return;}
    if(id==='checkin'){ctx.openModal('Bugünün niyeti',`<p class="side-task-text">Bugün kendine nasıl alan açacaksın?</p><p class="muted">Bir niyet seç. Günlük görevini başlatıp 20 XP kazan.</p><div class="intention-choices">${['Düzenli kalacağım','Formuma odaklanacağım','Dinlenmeye alan açacağım'].map(t=>`<button class="button secondary full" data-intention>${t}</button>`).join('')}</div>`);$$('[data-intention]').forEach(el=>el.onclick=()=>finish(ctx,'checkin'));return;}
    const q=sideQuest(ctx.getState().hunter,dateKey());if(!q?.unlocked){ctx.toast('Yan görev henüz açılmadı.');return;}
    ctx.openModal(q.name,`<p class="eyebrow">YAN GÖREV / +45 XP</p><p class="side-task-text">${esc(q.text)}</p><form id="side-task-form">${q.id==='reflection'?'<label>Bugünün notu<textarea id="side-task-note" rows="4" minlength="10" maxlength="400" required placeholder="Kendi yolculuğundan birkaç cümle…"></textarea></label>':'<label class="check-line"><input id="side-task-check" type="checkbox" required>Bu görevi tamamladım.</label>'}<button class="button primary full" type="submit">Görevi tamamla · +45 XP</button></form>`);
    $('#side-task-form').onsubmit=e=>{e.preventDefault();finish(ctx,'side',$('#side-task-note')?.value||'');};
  });
  $$('[data-rest-day]').forEach(b=>b.onclick=()=>{ctx.openModal('Toparlanma protokolü',`<p class="side-task-text">Bugün dinlenmeye alan aç.</p><p class="muted">Dinlenmeyi seçmek ana görevini tamamlar ve 60 XP kazandırır. Programını veya takvimini değiştirmez; aynı gün antrenman yapmak ikinci bir ödül vermez.</p><button class="button primary full" id="confirm-rest-day">Bugün dinleniyorum · +60 XP</button>`);$('#confirm-rest-day').onclick=()=>finish(ctx,'rest');});
  $$('[data-hunter-style]').forEach(b=>b.onclick=()=>ctx.save(s=>{if(!HUNTER_STYLES.includes(b.dataset.hunterStyle))throw Error('Görünüm bulunamadı.');s.hunter.style=b.dataset.hunterStyle;},'Karakter görünümün değişti.'));
  $$('[data-stat]').forEach(b=>b.onclick=()=>ctx.save(s=>spendPoint(s.hunter,b.dataset.stat),'Yetenek puanı eklendi.'));
  $$('[data-stage-preview]').forEach(b=>b.onclick=()=>{
    const stage=FIGHTER_STAGES.find(s=>s.id===b.dataset.stagePreview);if(!stage)return;
    const h=ctx.getState().hunter,level=levelInfo(totalXp(h)).level,current=stageForLevel(level);
    const status=current.id===stage.id?'Şu an bu görünümde oynuyorsun.':level<stage.level?'Seviye '+stage.level+'’e ulaştığında bu görünüm otomatik açılacak.':'Bu aşamayı tamamladın; mevcut görünümün '+current.name+'.';
    ctx.openModal(fighterFor(h.style).name+' · '+stage.name,'<div class="stage-preview"><span class="system-tag">GÖRÜNÜM ÖNİZLEMESİ</span><div class="stage-preview-art">'+hunterAvatar({style:h.style,level:stage.level})+'</div><h3>Seviye '+stage.range+'</h3><p>'+stage.detail+'</p><div class="info-box">'+status+'</div><p class="field-note">Önizleme seviyeni veya seçili karakterini değiştirmez.</p></div>');
  });
  $$('[data-title]').forEach(b=>b.onclick=()=>ctx.save(s=>{if(!titlesFor(s.hunter).some(t=>t.id===b.dataset.title&&t.unlocked))throw Error('Bu ünvan henüz açılmadı.');s.hunter.title=b.dataset.title;},'Ünvanın değişti.'));
}
