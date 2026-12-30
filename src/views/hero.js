// "Karakter": seviye, yetenekler, haftalık kapı ve ünvanlar.
import {icon,esc,num,bar,act,button,iconButton,head} from '../ui.js';
import {app,actions,commit,openSheet} from '../app.js';
import {hunterAvatar,gateBoss} from '../hunter-art.js';
import {FIGHTERS,FIGHTER_STAGES,stageForLevel,fighterFor,fighterImage} from '../fighter-stages.js';
import {STATS,statBonus,levelInfo,totalXp,titlesFor,freePoints,spendPoint,bossInfo,mainDays,dayXp,streak,HUNTER_STYLES} from '../hunter.js';
import {fmtDate} from '../dates.js';

export function heroView(state,today){
  const h=state.hunter,l=levelInfo(totalXp(h)),stage=stageForLevel(l.level),next=FIGHTER_STAGES.find(s=>s.level>l.level),titles=titlesFor(h),points=freePoints(h),days=streak(state,today);
  const past=Object.entries(h.days).filter(([,d])=>d.claims.length).sort(([a],[b])=>b.localeCompare(a)).slice(0,7);
  return `<section class="hero"><div class="hero-art">${hunterAvatar({style:h.style,level:l.level})}</div>
      <div class="hero-info"><h2>${esc(state.profile.name||'Sporcu')}</h2><p>${esc(titles.find(t=>t.id===h.title)?.name||'')}</p><strong class="hero-level">${l.level}<small>seviye</small></strong>
        <dl><div><dt>Görünüm</dt><dd>${stage.name}</dd></div><div><dt>Seri</dt><dd>${days} gün</dd></div><div><dt>Rekor</dt><dd>${h.records.length}</dd></div></dl></div>
      <div class="hero-xp">${bar(l.percent,'xp seg','Seviye ilerlemesi')}<p>${num(l.progress)} / ${num(l.needed)} XP${next?`<span>${next.name} görünümü ${next.level}. seviyede</span>`:''}</p></div></section>
    <div class="segments" role="group" aria-label="Karakter">${FIGHTERS.map(f=>`<button type="button" class="${h.style===f.id?'on':''}" aria-pressed="${h.style===f.id}" ${act('style',f.id)}>${f.name}</button>`).join('')}</div>
    <section class="block">${head('Yetenekler',points?`<span class="points">${points} puan</span>`:'<small>Her seviyede 3 puan</small>')}
      ${STATS.map(s=>`<div class="stat"><span class="lead">${icon(s.icon)}</span><span class="txt"><b>${s.name} ${10+h.points[s.id]}</b><small>${s.effect[0].toLocaleUpperCase('tr')+s.effect.slice(1)} XP’si +%${num(statBonus(h.points[s.id]),1)}</small></span>${points?iconButton('plus','stat',`${s.name} puanı ver`,s.id):''}</div>`).join('')}${points>5?`<button type="button" class="text" ${act('stats-even')}>Hepsini eşit dağıt</button>`:''}</section>
    ${gateCard(h,today)}
    <section class="block">${head('Ünvanlar')}<div class="titles">${titles.map(t=>`<button type="button" class="${h.title===t.id?'on':''}" ${act('title',t.id)} ${t.unlocked?'':'disabled'} aria-pressed="${h.title===t.id}">${icon(t.unlocked?'award':'lock')}<span class="txt"><b>${t.name}</b><small>${t.how}</small></span></button>`).join('')}</div></section>
    <section class="block">${head('Görünümler')}<div class="stages">${FIGHTER_STAGES.map(s=>`<button type="button" class="${stage.id===s.id?'on':l.level<s.level?'locked':''}" data-stage-preview="${s.id}" ${act('stage',s.id)} aria-label="${s.name} görünümünü incele"><img src="${fighterImage(h.style,s.level)}" alt="" loading="lazy" width="80" height="120"><b>${s.name}</b><small>${s.level}. seviye</small></button>`).join('')}</div></section>
    <details class="fold"><summary><span class="txt"><b>Son günler</b><small>${mainDays(h)} ana görev günü, ${Object.keys(h.bosses).length} kapı</small></span>${icon('chevron-down')}</summary><ul class="log">${past.map(([d,v])=>`<li><span>${fmtDate(d,{day:'numeric',month:'long'})}${v.note?`<small>${esc(v.note)}</small>`:''}</span><span>+${num(dayXp(v))} XP</span></li>`).join('')}</ul></details>
    ${button('Seviye sistemi nasıl çalışır?','hero-help',{ico:'circle-help',tone:'text',wide:true})}`;
}
function gateCard(h,today){
  const b=bossInfo(h,today);
  return `<section class="boss ${b.defeated?'done':''}"><div class="boss-art">${gateBoss({phase:b.defeated?2:b.count?1:0})}</div><div><h2>${b.name}</h2><p>${b.defeated?'Yenildi. Yeni rakibin pazartesi gelir.':`Bu hafta ${b.target} gün antrenman ya da planlı dinlenme yap.`}</p>${bar(b.count/b.target*100,'gate','Haftalık kapı')}<p class="hint">${b.count} / ${b.target} gün${b.defeated?'':`, yenince +${b.reward} XP`}</p></div></section>`;
}
actions.style=id=>commit(s=>{if(!HUNTER_STYLES.includes(id))throw Error('Görünüm bulunamadı.');s.hunter.style=id;});
actions.stat=id=>commit(s=>spendPoint(s.hunter,id));
actions['stats-even']=()=>commit(s=>{const h=s.hunter;while(freePoints(h)>0)spendPoint(h,Object.keys(h.points).sort((a,b)=>h.points[a]-h.points[b])[0]);},'Puanların eşit dağıtıldı.',{undo:true});
actions.title=id=>commit(s=>{if(!titlesFor(s.hunter).some(t=>t.id===id&&t.unlocked))throw Error('Bu ünvan henüz açılmadı.');s.hunter.title=id;});
export function stageSheet(h,id){
  const stage=FIGHTER_STAGES.find(s=>s.id===id);if(!stage)return null;
  const level=levelInfo(totalXp(h)).level,current=stageForLevel(level);
  const status=current.id===stage.id?'Şu anki görünümün.':level<stage.level?`Seviye ${stage.level}’e ulaştığında kendiliğinden açılır.`:'Bu aşamayı geçtin.';
  return {title:`${fighterFor(h.style).name}: ${stage.name}`,view:()=>`<div class="preview">${hunterAvatar({style:h.style,level:stage.level})}</div><p class="lead-text center">${stage.detail} ${status}</p>`};
}
actions.stage=id=>{const sheet=stageSheet(app.state.hunter,id);if(sheet)openSheet(sheet);};
actions['hero-help']=()=>openSheet({title:'Seviye sistemi',view:()=>`<ul class="notes big-notes">
  <li>Her gün uygulamayı açmak, antrenman, su hedefi ve görevler XP verir. Ödüller kendiliğinden eklenir.</li>
  <li>Antrenman XP’si programın zorluğuna göre 80–320 arasıdır. Setlerin en az %70’ini yaparsan antrenman sayılır.</li>
  <li>Planındaki dinlenme günleri 60 XP verir ve serini bozmaz.</li>
  <li>Geçmişteki en ağır kilonu ya da o kiloda en çok tekrarını geçersen rekor olur: +25 XP, günde en çok 3.</li>
  <li>Haftada 5 gün ana görevini tamamlarsan kapı yenilir: +180 XP.</li>
  <li>Görünümün 25, 50 ve 75. seviyelerde değişir. Düzenli antrenmanla 25. seviye 2–3 ay sürer.</li>
  <li>Her yetenek puanı kendi alanındaki XP’yi %0,5 artırır.</li>
  <li>Kazandığın XP silinmez. Puanlar oyun içindir, gerçek gücünü ölçmez.</li></ul>`});
