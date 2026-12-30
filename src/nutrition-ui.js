import {FOODS,foodById,ACTIVITY,bmi,bodyFat,bmr,targets,dayTotals,entryMacros,mealPlan,shoppingList} from './nutrition.js';
import {dateKey} from './store.js';
import {SHAKE,shakeEntries,shakeTotals,shakePortions} from './recipes.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>`<i data-lucide="${n}"></i>`;
const nf=(n,d=0)=>Number(n).toLocaleString('tr-TR',{maximumFractionDigits:d});
const qf=q=>nf(q,2);
let planDay=0;
const groups=()=>[...new Set(FOODS.map(f=>f.group))];
function bar(pct,cls=''){return `<div class="seg-bar ${cls}"><span style="width:${Math.max(0,Math.min(100,pct))}%"></span></div>`;}
function shakeCard(entries){
  const t=shakeTotals(),done=shakePortions(entries);
  return `<section class="card nut-card"><div class="section-top"><div><p class="eyebrow">TARİF</p><h2>${esc(SHAKE.name)}</h2></div><b class="nut-total">${nf(t.kcal)}<small> kcal · ${nf(t.p)} g protein</small></b></div>
${SHAKE.items.map(i=>`<div class="food-item"><div><strong>${esc(i.text)}</strong><small>${esc(i.amount)}</small></div></div>`).join('')}
<h3 class="shop-group">Yapılışı</h3><ol class="recipe-steps">${SHAKE.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
${done>=1?'<p class="recipe-done" role="status">Bugünkü shake tamam ✓</p>':`<label class="shop-item"><input type="checkbox" id="shake-banana"><span>Muz da ekledim</span><b>+105 kcal</b></label>
<div class="recipe-actions">${done?'':`<button type="button" class="button primary" data-shake="1">${icon('plus')}Tamamını içtim</button>`}<button type="button" class="button secondary" data-shake="0.5">${done?'Kalan yarısını içtim':'Yarısını içtim'}</button></div>`}
<p class="field-note">Günde 1 kez yeter. İlk günler yarısını iç, kalanını dolapta tut ve aynı gün bitir. Gainer ve fındık ezmesi değerleri tahminidir. Böbrek rahatsızlığın varsa veya düzenli ilaç kullanıyorsan önce doktoruna sor.</p></section>`;
}
export function nutritionView(state){
  const n=state.nutrition,today=dateKey(),entries=n.log[today]||[],tot=dayTotals(entries),t=targets(n),bf=bodyFat(n),b=bmi(n.weight,n.height);
  const goal=t?t.kcal:0,left=goal?Math.round(goal-tot.kcal):null;
  const plan=t?mealPlan(t.kcal,7):[],list=t?shoppingList(plan):{};
  const dayNames=['Gün 1','Gün 2','Gün 3','Gün 4','Gün 5','Gün 6','Gün 7'];
  return `<div class="nutrition">
<section class="card nut-card"><div class="section-top"><div><p class="eyebrow">VÜCUT ANALİZİ</p><h2>Boy, kilo ve hedef</h2></div>${icon('ruler')}</div>
<form id="nut-form" class="nut-form"><div class="form-grid"><label>Cinsiyet<select name="sex"><option value="m" ${n.sex==='m'?'selected':''}>Erkek</option><option value="f" ${n.sex==='f'?'selected':''}>Kadın</option></select></label><label>Yaş<input name="age" inputmode="numeric" value="${esc(n.age)}" placeholder="30" required></label></div>
<div class="form-grid"><label>Boy (cm)<input name="height" inputmode="decimal" value="${esc(n.height)}" placeholder="178" required></label><label>Kilo (kg)<input name="weight" inputmode="decimal" value="${esc(n.weight)}" placeholder="80" required></label></div>
<details class="nut-more"><summary>Daha doğru yağ oranı için ölçü ekle (isteğe bağlı)</summary><div class="form-grid"><label>Bel (cm)<input name="waist" inputmode="decimal" value="${esc(n.waist)}" placeholder="göbek hizası"></label><label>Boyun (cm)<input name="neck" inputmode="decimal" value="${esc(n.neck)}"></label></div><label>Kalça (cm, kadınlar için)<input name="hip" inputmode="decimal" value="${esc(n.hip)}"></label></details>
<label>Aktiflik<select name="activity">${ACTIVITY.map(([v,l])=>`<option value="${v}" ${n.activity===v?'selected':''}>${l}</option>`).join('')}</select></label>
<div class="form-grid"><label>Hedef kilo (kg)<input name="goalWeight" inputmode="decimal" value="${esc(n.goalWeight)}" placeholder="75"></label><label>Haftalık tempo<select name="rate">${[['0.25','Yavaş · 0,25 kg'],['0.5','Dengeli · 0,5 kg'],['0.75','Hızlı · 0,75 kg']].map(([v,l])=>`<option value="${v}" ${n.rate===v?'selected':''}>${l}</option>`).join('')}</select></label></div>
<button class="button primary full">${icon('calculator')}Hesapla ve kaydet</button></form>
${t?`<div class="nut-result"><div class="nut-stats"><div><small>BKİ</small><b>${nf(b,1)}</b></div><div><small>YAĞ ORANI</small><b>${bf?`%${nf(bf.percent,1)}`:'—'}</b><em>${bf?esc(bf.label):''}</em></div><div><small>BAZAL</small><b>${nf(bmr(n))}</b><em>kcal</em></div><div><small>GÜNLÜK İHTİYAÇ</small><b>${nf(t.tdee)}</b><em>kcal</em></div></div>
<div class="nut-target"><span>${t.dir==='lose'?'Kilo vermek için':t.dir==='gain'?'Kilo almak için':'Kilonu korumak için'} günlük hedefin</span><strong>${nf(t.kcal)}<small> kcal</small></strong><p>Protein ${t.protein} g · Karbonhidrat ${t.carb} g · Yağ ${t.fat} g${t.weeks?` · Tahmini süre: yaklaşık ${t.weeks} hafta`:''}</p></div>
${t.notes.map(x=>`<div class="warning">${esc(x)}</div>`).join('')}
<p class="field-note">${bf?`Yağ oranı yöntemi: ${esc(bf.method)}. `:''}Bu değerler tahmindir (±4–6 puan); tıbbi tanı değildir. Sağlık sorunun varsa, hamileysen ya da yeme bozukluğu geçmişin varsa beslenme planını bir diyetisyen veya doktorla yap.</p></div>`:`<p class="muted">Boy, kilo ve yaşını girince hesaplayacağım.</p>`}</section>

<section class="card nut-card"><div class="section-top"><div><p class="eyebrow">BUGÜN</p><h2>Yediklerim</h2></div><b class="nut-total">${nf(tot.kcal)}${goal?`<small> / ${nf(goal)} kcal</small>`:'<small> kcal</small>'}</b></div>
${goal?bar(tot.kcal/goal*100,tot.kcal>goal*1.05?'hp':'xp')+`<p class="field-note">${left>=0?`${nf(left)} kcal hakkın kaldı`:`${nf(-left)} kcal hedefin üstündesin`} · Protein ${nf(tot.p)}/${t.protein} g · Karb ${nf(tot.c)} g · Yağ ${nf(tot.f)} g</p>`:''}
<form id="food-form" class="food-form"><label>Yiyecek<select name="food" id="food-select">${groups().map(g=>`<optgroup label="${esc(g)}">${FOODS.filter(f=>f.group===g).map(f=>`<option value="${f.id}">${esc(f.name)} · ${esc(f.unit)} · ${f.kcal} kcal</option>`).join('')}</optgroup>`).join('')}</select></label>
<div class="food-row"><label>Miktar<input name="qty" id="food-qty" type="number" min="0.25" max="50" step="0.25" value="1" inputmode="decimal"></label><div class="food-preview" id="food-preview" aria-live="polite"></div></div>
<button class="button primary full">${icon('plus')}Günlüğe ekle</button></form>
<div class="food-list">${entries.length?entries.map((e,i)=>{const f=foodById(e.f),m=entryMacros(e);return `<div class="food-item"><div><strong>${esc(f.name)}</strong><small>${qf(e.q)} × ${esc(f.unit)}</small></div><b>${nf(m.kcal)} kcal</b><button class="icon-button subtle" data-food-del="${i}" aria-label="${esc(f.name)} sil">${icon('x')}</button></div>`;}).join(''):'<p class="muted">Henüz bir şey eklemedin. Yukarıdan seçip miktarını yaz; kalori otomatik toplanır.</p>'}</div></section>

${shakeCard(entries)}

${t?`<section class="card nut-card"><div class="section-top"><div><p class="eyebrow">YEMEK LİSTESİ</p><h2>Haftalık menü</h2></div><span class="muted">${nf(t.kcal)} kcal/gün</span></div>
<div class="plan-tabs">${dayNames.map((d,i)=>`<button type="button" data-plan-day="${i}" class="${planDay===i?'selected':''}">${d}</button>`).join('')}</div>
${plan[planDay].meals.map((m,mi)=>`<div class="plan-meal"><div class="plan-head"><strong>${m.name}</strong><span>${nf(m.kcal)} kcal</span><button class="text-button" data-plan-add="${planDay}:${mi}">${icon('plus')}Günlüğe ekle</button></div><ul>${m.items.map(it=>{const f=foodById(it.f);return `<li>${qf(it.q)} × ${esc(f.name)} <small>(${esc(f.unit)})</small></li>`;}).join('')}</ul></div>`).join('')}
<p class="field-note">Gün toplamı yaklaşık ${nf(plan[planDay].kcal)} kcal. Menü hedefine göre otomatik hazırlanır; alerjin veya sevmediğin bir yiyecek varsa günlüğe kendi seçtiklerini ekleyebilirsin.</p></section>
<section class="card nut-card"><div class="section-top"><div><p class="eyebrow">ALIŞVERİŞ</p><h2>Haftalık alışveriş listesi</h2></div>${icon('shopping-basket')}</div>
${Object.entries(list).map(([g,items])=>`<h3 class="shop-group">${esc(g)}</h3>${items.map(it=>`<label class="shop-item ${n.checked[it.f]?'done':''}"><input type="checkbox" data-shop="${it.f}" ${n.checked[it.f]?'checked':''}><span>${esc(it.name)}</span><b>${qf(it.q)} × ${esc(it.unit)}</b></label>`).join('')}`).join('')}
<button class="text-button" id="shop-reset">Tüm işaretleri temizle</button></section>`:''}</div>`;
}
export function bindNutrition(ctx){
  const $=s=>document.querySelector(s);
  const state=()=>ctx.state();
  const f=$('#nut-form');
  if(f)f.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));const n=state().nutrition;
    for(const k of ['sex','age','height','weight','waist','neck','hip','activity','goalWeight','rate'])n[k]=String(d[k]??'').trim().replace(',','.');
    try{state().nutrition=ctx.validate(n);}catch(err){ctx.toast('Değerleri kontrol et: boy 100–250 cm, kilo 30–350 kg, yaş 10–100.');return;}
    ctx.commit('Hesaplandı ve kaydedildi.');};
  const upd=()=>{const food=foodById($('#food-select')?.value),q=Number($('#food-qty')?.value)||0;if(food&&$('#food-preview'))$('#food-preview').innerHTML=`<b>${nf(food.kcal*q)} kcal</b><small>${nf(food.p*q,1)} g protein</small>`;};
  $('#food-select')&&($('#food-select').onchange=upd);$('#food-qty')&&($('#food-qty').oninput=upd);upd();
  const ff=$('#food-form');
  if(ff)ff.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(ff)),q=Number(d.qty);if(!foodById(d.food)||!(q>0&&q<=50)){ctx.toast('Miktarı kontrol et.');return;}
    (state().nutrition.log[dateKey()]||=[]).push({f:d.food,q});ctx.commit(`${foodById(d.food).name} eklendi · ${nf(foodById(d.food).kcal*q)} kcal`);};
  document.querySelectorAll('[data-food-del]').forEach(b=>b.onclick=()=>{const l=state().nutrition.log[dateKey()];l.splice(Number(b.dataset.foodDel),1);if(!l.length)delete state().nutrition.log[dateKey()];ctx.commit('Silindi.');});
  document.querySelectorAll('[data-shake]').forEach(b=>b.onclick=()=>{const l=(state().nutrition.log[dateKey()]||=[]),portion=Number(b.dataset.shake);
    if(shakePortions(l)+portion>1)return;const add=shakeEntries(portion,!!$('#shake-banana')?.checked);l.push(...add);const kcal=dayTotals(add).kcal;ctx.commit(`Shake günlüğe eklendi · ${nf(kcal)} kcal`);});
  document.querySelectorAll('[data-plan-day]').forEach(b=>b.onclick=()=>{planDay=Number(b.dataset.planDay);ctx.render();});
  document.querySelectorAll('[data-plan-add]').forEach(b=>b.onclick=()=>{const [d,m]=b.dataset.planAdd.split(':').map(Number),t=targets(state().nutrition),meal=mealPlan(t.kcal,7)[d].meals[m];
    const l=(state().nutrition.log[dateKey()]||=[]);for(const it of meal.items)l.push({f:it.f,q:it.q});ctx.commit(`${meal.name} günlüğe eklendi · ${meal.kcal} kcal`);});
  document.querySelectorAll('[data-shop]').forEach(b=>b.onchange=()=>{const c=state().nutrition.checked;if(b.checked)c[b.dataset.shop]=true;else delete c[b.dataset.shop];ctx.persist();b.closest('.shop-item').classList.toggle('done',b.checked);});
  $('#shop-reset')&&($('#shop-reset').onclick=()=>{state().nutrition.checked={};ctx.commit('İşaretler temizlendi.');});
}
