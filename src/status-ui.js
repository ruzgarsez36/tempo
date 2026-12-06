import {levelInfo,totalXp,questsFor,bossInfo} from './hunter.js';
import {hunterAvatar} from './hunter-art.js';
import {stageForLevel,fighterFor} from './fighter-stages.js';
import {dateKey} from './store.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>`<i data-lucide="${n}"></i>`;
const num=n=>Number(n).toLocaleString('tr-TR');
const seg=(pct,cls='')=>`<div class="seg-bar ${cls}"><span style="width:${Math.max(0,Math.min(100,pct))}%"></span></div>`;
function stats(state,l){
  const p=state.hunter.points;
  return [['GÜÇ','dumbbell',10+p.power],['ODAK','scan-eye',10+p.focus],['İRADE','shield-check',10+p.resolve],['SEVİYE','zap',l.level]];
}
export function hudBar(state){
  const h=state.hunter,l=levelInfo(totalXp(h)),today=dateKey(),water=state.water?.[today]||0,goal=Number(state.profile.waterGoal)||2500;
  return `<div class="hud" aria-label="Oyun durumu"><div class="hud-lv"><small>LV</small><strong>${l.level}</strong></div><div class="hud-bars"><div class="hud-row"><b>${esc(state.profile.name||'Sporcu')}</b><span>${l.rank} RÜTBE</span></div><div class="hud-row"><i class="hud-tag xp">XP</i>${seg(l.percent,'xp')}<em>${num(l.progress)}/${num(l.needed)}</em></div><div class="hud-row"><i class="hud-tag hp">SU</i>${seg(water/goal*100,'hp')}<em>${num(water)}/${num(goal)} ml</em></div></div></div>`;
}
export function statusWindow(state){
  const h=state.hunter,l=levelInfo(totalXp(h)),today=dateKey(),qs=questsFor(state,today),done=qs.filter(q=>q.claimed).length,b=bossInfo(h,today);
  const stage=stageForLevel(l.level),cls=fighterFor(h.style);
  const water=state.water?.[today]||0,goal=Number(state.profile.waterGoal)||2500;
  return `<section class="status-window" aria-label="Durum penceresi"><i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
<header class="sw-head"><span class="sw-title">${icon('scan-line')}DURUM PENCERESİ</span><span class="sw-rank">${l.rank}</span></header>
<div class="sw-body"><div class="sw-figure">${hunterAvatar({style:h.style,level:l.level})}<span class="sw-stage">${esc(stage.name.toLocaleUpperCase('tr'))}</span></div>
<div class="sw-info"><h2>${esc(state.profile.name||'Sporcu')}</h2><dl class="sw-meta"><div><dt>SINIF</dt><dd>${esc(cls.name)}</dd></div><div><dt>AŞAMA</dt><dd>${esc(stage.name)}</dd></div><div><dt>GÖREV</dt><dd>${done}/${qs.length}</dd></div></dl>
<div class="sw-level"><span>SEVİYE</span><strong>${String(l.level).padStart(2,'0')}</strong></div>
<div class="sw-bar"><label>XP<b>${num(l.progress)} / ${num(l.needed)}</b></label>${seg(l.percent,'xp')}</div>
<div class="sw-bar"><label>SU · BUGÜN<b>${num(water)} / ${num(goal)} ml</b></label>${seg(water/goal*100,'hp')}</div>
<div class="sw-bar"><label>HAFTALIK KAPI · KAT ${String(b.floor).padStart(2,'0')}<b>${b.defeated?'TEMİZLENDİ':`${b.count} / ${b.target}`}</b></label>${seg(b.defeated?100:b.count/b.target*100,'gate')}</div>
<ul class="sw-stats">${stats(state,l).map(([n,ic,v])=>`<li>${icon(ic)}<span>${n}</span><b>${v}</b></li>`).join('')}</ul></div></div>
<footer class="sw-actions"><button class="button primary" data-go="quests">${icon('scroll-text')}Görevler</button><button class="button secondary" data-go="programs">${icon('dumbbell')}Antrenman</button><button class="button secondary" data-go="progress">${icon('trending-up')}Gelişim</button></footer></section>`;
}
export function levelUpOverlay(level,rank){
  return `<div class="levelup" role="dialog" aria-modal="true" aria-label="Seviye atladın"><div class="levelup-box"><i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i><span class="lu-sys">[ SİSTEM ]</span><h2>SEVİYE ATLADIN</h2><div class="lu-num">${level}</div><p>${rank} rütbesi · Yeni yetenek puanları açıldı</p><button class="button primary full" data-levelup-close>Devam et</button></div></div>`;
}
