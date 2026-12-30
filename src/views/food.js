// "Beslenme": günlük, shake, menü ve alışveriş.
import {icon,esc,num,bar,act,button,iconButton,head,line,field,options,empty} from '../ui.js';
import {app,actions,inputs,forms,commit,persist,openSheet,refreshSheet,closeSheet,closeAll,toast} from '../app.js';
import {dateKey,addDays,weekDays,weekdayOf,nearName,fmtDate,DAY_SHORT,DAY_LONG} from '../dates.js';
import {FOODS,FOOD_GROUPS,ACTIVITY,targets,bodyFat,bmr,dayTotals,entryFood,entryMacros,mealPlan,shoppingList,unitOf,amountOf,withAmount,amountText,shortName,frequentFoods,ownItem,fold} from '../nutrition.js';
import {SHAKE_NAME,QUICK_ADD,shakeItems,addItem,shakeEntry,shakePortions,shakeSteps,shakeNotes} from '../recipes.js';
import {saveBody,saveWeight} from '../store.js';
import {searchBox,chips} from './training.js';

export const FOOD_TABS=[['today','Günlük'],['shake','Shake'],['menu','Menü'],['shop','Alışveriş']];
const today=()=>dateKey();
const n=()=>app.state.nutrition;
let day=today(),menuDay=null;
export function resetDay(){day=today();menuDay=null;}
const log=()=>n().log[day]||[];
const amount=item=>String(amountOf(item)).replace('.',',');
/** Food name inside a sentence: "Tam buğday ekmeği" → "tam buğday ekmeği", brand names stay as they are. */
const inText=name=>/[A-ZÇĞİÖŞÜ]/.test(name.slice(1))?name:name[0].toLocaleLowerCase('tr')+name.slice(1);

/* ---------- Günlük ---------- */
function goalLine(t){
  if(!t)return `<section class="note"><b>Günlük kalori hedefin yok.</b><p>Boy, kilo, yaş ve hedef kilonu gir; ne kadar yemen gerektiğini hesaplayalım.</p><div>${button('Hedef kur','food-goal',{tone:'go'})}</div></section>`;
  return line({name:'food-goal',ico:'target',title:`Günlük hedefin ${num(t.kcal)} kcal`,sub:t.weeks?`${num(n().weight,1)} kg’dan ${num(n().goalWeight,1)} kg’a yaklaşık ${t.weeks} hafta`:'Kilonu korumak için',cls:'boxed'});
}
function dayTab(){
  const t=targets(n()),entries=log(),sum=dayTotals(entries),left=t?Math.round(t.kcal-sum.kcal):0,isToday=day===today();
  const recent=frequentFoods(n().log,today()),shakeLeft=1-shakePortions(entries);
  return `<div class="day-nav">${iconButton('chevron-left','food-day','Önceki gün',-1)}<h2>${isToday?'Bugün':nearName(day)}${isToday?'':`<small>${fmtDate(day,{day:'numeric',month:'long',weekday:'long'})}</small>`}</h2>${iconButton('chevron-right','food-day','Sonraki gün',1,isToday?'off':'')}</div>
    <section class="block"><p class="big">${num(sum.kcal)}<small>${t?` / ${num(t.kcal)}`:''} kcal</small></p>${t?`${bar(sum.kcal/t.kcal*100,'food','Kalori hedefi')}
      <p class="hint">${left>0?(t.dir==='gain'?`Hedef için ${num(left)} kcal daha ye`:`${num(left)} kcal hakkın kaldı`):t.dir==='lose'&&left<-100?`Hedefin ${num(-left)} kcal üstündesin`:'Hedef tamam'}</p>`:''}
      <div class="macros">${[['Protein',sum.p,t?.protein],['Karbonhidrat',sum.c,t?.carb],['Yağ',sum.f,t?.fat]].map(([name,v,goal])=>`<span><small>${name}</small><b>${num(v)}${goal?`<small> / ${goal} g</small>`:'<small> g</small>'}</b>${goal?bar(v/goal*100,'food thin',name):''}</span>`).join('')}</div></section>
    ${button('Yemek ekle','food-pick',{tone:'go',ico:'plus',wide:true})}
    <div class="chips">${shakeLeft>0?`<button type="button" class="chip" ${act('shake-drink',shakeLeft)}>${icon('plus')}Shake <small>${num(dayTotals(shakeItems(n())).kcal*shakeLeft)}</small></button>`:''}${recent.map((it,i)=>`<button type="button" class="chip" ${act('food-again',i)}>${icon('plus')}${esc(shortName(entryFood(it).name))} <small>${amountText(it)}</small></button>`).join('')}</div>
    <section class="stack">${entries.map((e,i)=>`<div class="entry">${e.n===SHAKE_NAME?'<span class="txt">':`<button type="button" class="txt" ${act('food-edit',i)} aria-label="${esc(entryFood(e).name)} miktarını değiştir">`}<b>${esc(shortName(entryFood(e).name))}</b><small>${amountText(e)}</small>${e.n===SHAKE_NAME?'</span>':'</button>'}<b>${num(entryMacros(e).kcal)} kcal</b>${iconButton('x','food-remove',`${entryFood(e).name} sil`,i,'small')}</div>`).join('')||`<p class="quiet">${isToday?'Bugün henüz bir şey eklemedin.':'Bu gün kayıt yok.'}</p>`}</section>
    ${weekChart(t)}${goalLine(t)}`;
}
function weekChart(t){
  const days=Array.from({length:7},(_,i)=>addDays(today(),i-6)),sums=days.map(d=>dayTotals(n().log[d]||[]).kcal),filled=sums.filter(Boolean);if(filled.length<2)return '';
  const top=Math.max(t?.kcal||0,...sums)*1.05,avg=filled.reduce((a,b)=>a+b,0)/filled.length;
  return `<section class="block">${head('Son 7 gün',`<small>Ortalama ${num(avg)} kcal</small>`)}<div class="columns" ${t?`style="--goal:${t.kcal/top*100}%"`:''}>${days.map((d,i)=>`<button type="button" class="${d===day?'on':''}" ${act('food-goto',d)} aria-label="${fmtDate(d)}: ${num(sums[i])} kcal"><span><i style="height:${sums[i]/top*100}%"></i></span><small>${DAY_SHORT[weekdayOf(d)]}</small></button>`).join('')}</div></section>`;
}
actions['food-day']=d=>{const next=addDays(day,Number(d));if(next<=today()){day=next;app.render();}};
actions['food-goto']=d=>{day=d;app.render();window.scrollTo(0,0);};
const put=(s,entry)=>{(s.nutrition.log[day]||=[]).push(entry);};
actions['food-again']=i=>{const item=frequentFoods(n().log,today())[Number(i)];if(item)commit(s=>put(s,{...item}),`${shortName(entryFood(item).name)} eklendi, ${num(entryMacros(item).kcal)} kcal.`,{undo:true});};
actions['food-remove']=i=>commit(s=>{const l=s.nutrition.log[day];l.splice(Number(i),1);if(!l.length)delete s.nutrition.log[day];},'Silindi.',{undo:true});

/* ---------- Yiyecek seçici ---------- */
let pick=null;      // {target:'log'|'shake', q, group}
actions['food-pick']=()=>{if(app.view!=='food')day=today();openPicker('log');};
function openPicker(target){pick={target,q:'',group:'Tümü'};openSheet({tall:true,title:target==='shake'?'Shake’e ekle':'Yemek ekle',view:()=>`${searchBox('food-search','Yiyecek ara',pick.q)}${chips('food-group',pick.group,['Tümü',...FOOD_GROUPS])}<div id="food-list">${foodList()}</div>`,foot:()=>button('Listede yok, kendin ekle','food-own',{ico:'pencil',wide:true})});}
const foodRow=(f,arg)=>`<button type="button" class="line" ${act('food-choose',arg)}><span class="txt"><b>${esc(f.name)}</b><small>${esc(f.unit)}</small></span><span class="end">${num(f.kcal)} kcal</span></button>`;
const recents=()=>pick.q||pick.group!=='Tümü'?[]:frequentFoods(n().log,today(),5);
function foodList(){
  const words=fold(pick.q).split(/\s+/).filter(Boolean),list=FOODS.filter(f=>(pick.group==='Tümü'||f.group===pick.group)&&words.every(w=>fold(f.name).includes(w)));
  const mine=recents();
  return `${mine.length?`<h3>Sık eklediklerin</h3>${mine.map((it,i)=>`<button type="button" class="line" ${act('food-choose',`#${i}`)}><span class="txt"><b>${esc(entryFood(it).name)}</b><small>${amountText(it)}</small></span><span class="end">${num(entryMacros(it).kcal)} kcal</span></button>`).join('')}<h3>Tüm yiyecekler</h3>`:''}
    ${list.map(f=>foodRow(f,f.id)).join('')}${list.length?'':'<p class="quiet">Listede bulamadım. Alttaki düğmeyle paketin arkasındaki değerleri girebilirsin.</p>'}`;
}
inputs['food-search']=v=>{pick.q=v;document.getElementById('food-list').innerHTML=foodList();};
actions['food-group']=g=>{pick.group=g;refreshSheet();};
let amountItem=null,editing=null;
actions['food-choose']=arg=>{editing=null;amountItem=arg[0]==='#'?{...recents()[Number(arg.slice(1))]}:{f:arg,q:1};openAmount();};
actions['food-edit']=i=>{editing=Number(i);pick={target:'log',q:'',group:'Tümü'};amountItem={...log()[editing]};openAmount();};
const amountSum=()=>{const m=entryMacros(amountItem);return `<p class="big center">${num(m.kcal)}<small> kcal</small></p><p class="hint center">Protein ${num(m.p,1)} g, karbonhidrat ${num(m.c,1)} g, yağ ${num(m.f,1)} g</p>`;};
function openAmount(){openSheet({title:entryFood(amountItem).name,view:()=>`<div id="amount-sum">${amountSum()}</div><div class="amount">${iconButton('minus','amount-step','Azalt',-1)}<label><input inputmode="decimal" value="${amount(amountItem)}" data-input="amount" aria-label="Miktar"><small>${esc(unitOf(amountItem).label)}</small></label>${iconButton('plus','amount-step','Artır',1)}</div>`,
  foot:()=>button(editing!==null?'Kaydet':pick.target==='shake'?'Shake’e ekle':'Ekle','amount-save',{tone:'go',wide:true})});}
inputs.amount=v=>{const next=withAmount(amountItem,v.replace(',','.'));if(!next)return;amountItem=next;document.getElementById('amount-sum').innerHTML=amountSum();};
actions['amount-step']=d=>{const next=withAmount(amountItem,amountOf(amountItem)+Number(d)*unitOf(amountItem).step);if(!next)return;amountItem=next;document.querySelector('.amount input').value=amount(next);document.getElementById('amount-sum').innerHTML=amountSum();};
actions['amount-save']=()=>{
  const input=document.querySelector('.amount input').value.replace(',','.'),item=withAmount(amountItem,input);if(!item){toast('Miktarı kontrol et.');return;}
  const name=shortName(entryFood(item).name),kcal=num(entryMacros(item).kcal);
  if(editing!==null){const i=editing;closeSheet();commit(s=>{s.nutrition.log[day][i]=item;},`${name}: ${amountText(item)}, ${kcal} kcal.`,{undo:true});return;}
  if(pick.target==='shake'){closeAll();changeShake(addItem(shakeItems(n()),item),`${name} shake’e eklendi, +${kcal} kcal.`);return;}
  closeSheet();commit(s=>put(s,item),`${name} eklendi, ${kcal} kcal.`,{undo:true,quiet:false});
};
actions['food-own']=()=>openSheet({title:'Kendin ekle',view:()=>`<p class="lead-text">Bu değerler paketin arkasındaki tabloda yazar.</p><form id="own-form" data-form="own">${field('Adı','<input name="name" maxlength="40" required placeholder="Örneğin kakao">')}${field('Kaç gram ya da ml?','<input name="grams" inputmode="decimal" required placeholder="20">')}
  <div class="pair">${field('100 gramda kalori','<input name="kcal" inputmode="decimal" required placeholder="350">')}${field('100 gramda protein','<input name="protein" inputmode="decimal" placeholder="20">')}</div></form>`,foot:()=>'<button type="submit" form="own-form" class="btn go wide"><span>Ekle</span></button>'});
forms.own=f=>{
  const item=ownItem(Object.fromEntries(f));if(!item){toast('Değerleri kontrol et: 100 gramda en çok 900 kcal olur, protein kaloriyle uyumlu olmalı.');return;}
  if(pick.target==='shake'){closeAll();changeShake(addItem(shakeItems(n()),item),`${item.n} shake’e eklendi.`);return;}
  closeSheet();commit(s=>put(s,item),`${item.n} eklendi, ${num(entryMacros(item).kcal)} kcal.`,{undo:true});
};

/* ---------- Shake ---------- */
const changeShake=(items,message='',undo=true)=>commit(s=>{s.nutrition.shake=items;},message,{undo:undo&&!!message});
function shakeSummary(){
  const items=shakeItems(n()),t=dayTotals(items),entries=n().log[today()]||[],goal=targets(n())?.kcal,left=1-shakePortions(entries);
  return `<p class="big">${num(t.kcal)}<small> kcal, ${num(t.p)} g protein</small></p><p class="hint">Karbonhidrat ${num(t.c)} g, yağ ${num(t.f)} g.${left>0&&items.length?` ${left<1?'Kalan yarısını':'Hepsini'} içersen bugün ${num(dayTotals(entries).kcal+t.kcal*left)}${goal?` / ${num(goal)}`:''} kcal.`:''}</p>${shakeNotes(items).map(x=>`<p class="tip">${esc(x)}</p>`).join('')}`;
}
function shakeTab(){
  const items=shakeItems(n()),done=shakePortions(n().log[today()]||[]),off=!items.length;
  return `<section class="block">${head(SHAKE_NAME,n().shake?`<button type="button" class="text" ${act('shake-reset')}>İlk tarife dön</button>`:'')}<div id="shake-sum">${shakeSummary()}</div>
    ${done>=1?`<p class="mark wide">${icon('check')}Bugünkü shake günlüğe yazıldı</p>`:`<div class="pair">${done?'':button('Hepsini içtim','shake-drink',{arg:1,tone:'go',disabled:off})}${button(done?'Kalan yarısını içtim':'Yarısını içtim','shake-drink',{arg:.5,disabled:off,tone:done?'go':'soft'})}</div>`}</section>
    <section class="stack">${items.map((it,i)=>{const f=entryFood(it),u=unitOf(it);return `<div class="ingredient"><span class="txt"><b>${esc(shortName(f.name))}</b><small><span data-kcal="${i}">${num(entryMacros(it).kcal)}</span> kcal</small></span><span class="stepper">${iconButton('minus','shake-step',`${f.name} azalt`,`${i}:-1`,'small')}<label><input inputmode="decimal" value="${amount(it)}" data-input="shake-amount" data-change="shake-check" data-arg="${i}" aria-label="${esc(f.name)} miktarı"><small>${esc(shortName(u.label))}</small></label>${iconButton('plus','shake-step',`${f.name} artır`,`${i}:1`,'small')}</span>${iconButton('x','shake-remove',`${f.name} çıkar`,i,'small')}</div>`;}).join('')||empty('Shake boş','Alttan malzeme ekle.')}</section>
    <div class="chips">${QUICK_ADD.filter(id=>!items.some(x=>x.f===id)).map(id=>{const f=entryFood({f:id});return `<button type="button" class="chip" ${act('shake-quick',id)}>${icon('plus')}${esc(shortName(f.name))} <small>${num(f.kcal)}</small></button>`;}).join('')}</div>${button('Başka malzeme ekle','shake-pick',{ico:'plus',wide:true})}
    <details class="fold"><summary><span class="txt"><b>Nasıl yapılır?</b></span>${icon('chevron-down')}</summary><ol class="steps">${shakeSteps(items).map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="hint">Böbrek rahatsızlığın varsa ya da düzenli ilaç kullanıyorsan protein tozu için önce doktoruna danış.</p></details>`;
}
actions['shake-drink']=portion=>{
  const at=app.view==='food'&&app.tabs.food==='today'?day:today(),items=shakeItems(n()),p=Number(portion),used=shakePortions(n().log[at]||[]);
  if(!items.length||used+p>1.001)return;const e=shakeEntry(items,p);
  commit(s=>{(s.nutrition.log[at]||=[]).push(e);},`Shake eklendi, ${num(e.k*p)} kcal ve ${num(e.p*p)} g protein.`,{undo:true});
};
actions['shake-step']=arg=>{const [i,d]=arg.split(':').map(Number),items=shakeItems(n()),next=withAmount(items[i],amountOf(items[i])+d*unitOf(items[i]).step);if(!next){toast('Çıkarmak için × düğmesine bas.');return;}items[i]=next;changeShake(items);};
inputs['shake-amount']=(v,i)=>{const items=shakeItems(n()),next=withAmount(items[i],v.replace(',','.'));if(!next)return;items[i]=next;n().shake=items;persist();document.querySelector(`[data-kcal="${i}"]`).textContent=num(entryMacros(next).kcal);document.getElementById('shake-sum').innerHTML=shakeSummary();};
inputs['shake-check']=(v,i,el)=>{if(!withAmount(shakeItems(n())[i],v.replace(',','.'))){toast('Miktarı kontrol et.');el.value=amount(shakeItems(n())[i]);}};
actions['shake-remove']=i=>{const items=shakeItems(n()),name=shortName(entryFood(items[i]).name);changeShake(items.filter((_,x)=>x!==Number(i)),`${name} çıkarıldı.`);};
actions['shake-quick']=id=>{const item={f:id,q:1};changeShake(addItem(shakeItems(n()),item),`${shortName(entryFood(item).name)} eklendi, +${num(entryMacros(item).kcal)} kcal.`);};
actions['shake-pick']=()=>openPicker('shake');
actions['shake-reset']=()=>changeShake(null,'İlk tarife dönüldü.');

/* ---------- Menü ve alışveriş ---------- */
const planFor=()=>{const t=targets(n());return t?mealPlan(t.kcal,7,n().menuShake?shakeItems(n()):null):null;};
const noGoal=()=>empty('Önce hedefini kur','Menü ve alışveriş listesi günlük kalori hedefine göre hazırlanır.',button('Hedef kur','food-goal',{tone:'go'}));
const shakeSwitch=()=>`<label class="switch"><span class="txt"><b>Shake’i menüye kat</b><small>Ara öğünün yerine geçer, diğer öğünler ona göre küçülür.</small></span><input type="checkbox" role="switch" data-change="menu-shake" ${n().menuShake?'checked':''}></label>`;
function menuTab(){
  const plan=planFor();if(!plan)return noGoal();
  const week=weekDays(today()),now=(weekdayOf(today())+6)%7,i=menuDay??now,d=plan[i],key=week[i],added=new Set((n().log[key]||[]).map(e=>e.m).filter(Boolean)),canAdd=key<=today();
  return `<div class="chips days-row">${week.map((k,x)=>`<button type="button" class="chip ${x===i?'on':''} ${k===today()?'now':''}" ${act('menu-day',x)} aria-pressed="${x===i}" aria-label="${fmtDate(k)}">${DAY_SHORT[weekdayOf(k)]}</button>`).join('')}</div>
    <p class="count">${key===today()?'Bugün':DAY_LONG[weekdayOf(key)]}: ${num(d.kcal)} kcal, ${num(dayTotals(d.meals.flatMap(m=>m.items)).p)} g protein</p>
    <section class="stack">${d.meals.map((m,x)=>{const tag=m.shake?'shake':m.slot,done=added.has(tag);return `<div class="meal"><div class="meal-top"><b>${m.name}</b><small>${num(m.kcal)} kcal</small>${!canAdd?'':done?`<span class="mark">${icon('check')}${m.shake?'İçildi':'Yendi'}</span>`:button(m.shake?'İçtim':'Yedim','menu-eat',{arg:`${i}:${x}`,tone:'soft slim'})}</div>
      <p>${m.items.map(it=>`${amountText(it)} ${esc(inText(shortName(entryFood(it).name)))}`).join(', ')}</p></div>`;}).join('')}</section>${shakeSwitch()}`;
}
actions['menu-day']=x=>{menuDay=Number(x);app.render();};
actions['menu-eat']=arg=>{
  const [i,x]=arg.split(':').map(Number),m=planFor()[i].meals[x],key=weekDays(today())[i];
  if(m.shake){const e=shakeEntry(m.items,1-shakePortions(n().log[key]||[]));commit(s=>{(s.nutrition.log[key]||=[]).push(e);},`Shake eklendi, ${num(e.k*e.q)} kcal.`,{undo:true});return;}
  commit(s=>{const l=(s.nutrition.log[key]||=[]);for(const it of m.items)l.push({...it,m:m.slot});},`${m.name} günlüğe eklendi, ${num(m.kcal)} kcal.`,{undo:true});
};
inputs['menu-shake']=(_,__,el)=>commit(s=>{s.nutrition.menuShake=el.checked;});
function shopTab(){
  const plan=planFor();if(!plan)return noGoal();
  const list=shoppingList(plan),checked=n().checked,all=list.flatMap(g=>g.items),got=all.filter(x=>checked[x.key]).length;
  return `<div class="shop-top"><p class="count">${got?`${got} / ${all.length} alındı`:`Bir haftalık menü için ${all.length} ürün`}</p>${got?`<button type="button" class="text" ${act('shop-clear')}>İşaretleri kaldır</button>`:''}${iconButton('share','shop-share','Listeyi paylaş','','small')}</div>
    ${list.map(g=>`<section class="shop"><h3>${g.group}</h3>${g.items.map(x=>`<label class="shop-item"><input type="checkbox" data-change="shop" data-arg="${x.key}" ${checked[x.key]?'checked':''}><span>${esc(x.name)}</span><small>${x.amount}</small></label>`).join('')}</section>`).join('')}${shakeSwitch()}`;
}
inputs.shop=(_,key,el)=>commit(s=>{if(el.checked)s.nutrition.checked[key]=true;else delete s.nutrition.checked[key];});
actions['shop-clear']=()=>commit(s=>{s.nutrition.checked={};},'İşaretler kaldırıldı.',{undo:true});
actions['shop-share']=async()=>{
  const text=shoppingList(planFor()).map(g=>`${g.group}\n${g.items.filter(x=>!n().checked[x.key]).map(x=>`- ${x.name}: ${x.amount}`).join('\n')}`).filter(t=>t.includes('- ')).join('\n\n');
  try{if(navigator.share)await navigator.share({title:'Alışveriş listesi',text});else{await navigator.clipboard.writeText(text);toast('Liste kopyalandı.');}}catch(e){if(e.name!=='AbortError')toast('Liste paylaşılamadı.');}
};

/* ---------- Hedef ---------- */
actions['food-goal']=()=>openSheet({title:'Kalori hedefi',view:goalForm,foot:()=>'<button type="submit" form="goal-form" class="btn go wide"><span>Kaydet</span></button>'});
function goalForm(){
  const v=n(),p=app.state.profile,t=targets(v),fat=bodyFat(v),val=k=>esc(String(v[k]||p[k]||'').replace('.',','));
  return `<form id="goal-form" data-form="goal"><div class="trio-fields">${field('Yaş',`<input name="age" inputmode="numeric" required value="${val('age')}">`)}${field('Boy (cm)',`<input name="height" inputmode="decimal" required value="${val('height')}">`)}${field('Kilo (kg)',`<input name="weight" inputmode="decimal" required value="${val('weight')}">`)}</div>
    <div class="pair">${field('Cinsiyet',`<select name="sex">${options([['m','Erkek'],['f','Kadın']],v.sex)}</select>`)}${field('Hedef kilo (kg)',`<input name="goalWeight" inputmode="decimal" value="${val('goalWeight')}" placeholder="Aynı kalsın">`)}</div>
    ${field('Hareketliliğin',`<select name="activity">${options(ACTIVITY,v.activity)}</select>`)}${field('Haftada ne kadar?',`<select name="rate">${options([['0.25','0,25 kg, yavaş'],['0.5','0,5 kg, dengeli'],['0.75','0,75 kg, hızlı']],v.rate)}</select>`)}
    <details class="fold"><summary><span class="txt"><b>Mezura ölçüleri</b><small>Yağ oranı tahminini iyileştirir, zorunlu değil</small></span>${icon('chevron-down')}</summary><div class="trio-fields">${field('Bel (cm)',`<input name="waist" inputmode="decimal" value="${val('waist')}">`)}${field('Boyun (cm)',`<input name="neck" inputmode="decimal" value="${val('neck')}">`)}${field('Kalça (cm)',`<input name="hip" inputmode="decimal" value="${val('hip')}">`)}</div></details></form>
    ${t?`<div class="facts"><span><small>Vücudunun harcadığı</small><b>${num(t.tdee)} kcal</b></span><span><small>Dinlenirken harcadığı</small><b>${num(bmr(v))} kcal</b></span>${fat?`<span><small>Tahmini yağ oranı</small><b>%${num(fat.percent,1)}</b></span>`:''}</div>${t.notes.map(x=>`<p class="tip">${esc(x)}</p>`).join('')}`:''}
    <p class="hint">Bunlar tahmindir. Bir rahatsızlığın ya da yeme bozukluğu geçmişin varsa hedefini diyetisyen veya doktorla belirle.</p>`;
}
forms.goal=f=>{
  const v=Object.fromEntries([...f].map(([k,x])=>[k,String(x).trim().replace(',','.')])),between=(k,min,max,optional)=>optional&&v[k]===''||Number(v[k])>=min&&Number(v[k])<=max;
  if(!between('age',18,100)||!between('height',100,250)||!between('weight',30,350)||!between('goalWeight',30,350,true)){toast('Yaş 18–100, boy 100–250 cm, kilo 30–350 kg aralığında olmalı.');return;}
  if(!between('waist',30,250,true)||!between('neck',15,80,true)||!between('hip',40,250,true)){toast('Mezura ölçülerini kontrol et.');return;}
  closeSheet();
  commit(s=>{const changed=Number(v.weight)!==Number(s.profile.weight);Object.assign(s.nutrition,{sex:v.sex,activity:v.activity,rate:v.rate,goalWeight:v.goalWeight,waist:v.waist||'',neck:v.neck||'',hip:v.hip||''});saveBody(s,v);if(changed)saveWeight(s,today(),Number(v.weight));},()=>{const t=targets(n());return t?`Günlük hedefin ${num(t.kcal)} kcal.`:'Kaydedildi.';});
};
forms.weight=f=>{const kg=Number(String(f.get('kg')).trim().replace(',','.'));if(!(kg>=30&&kg<=350)){toast('Kilonu 30–350 kg arasında yaz.');return;}closeSheet();commit(s=>saveWeight(s,today(),kg),()=>{const t=targets(n());return `${num(kg,1)} kg kaydedildi.${t?` Günlük hedefin ${num(t.kcal)} kcal.`:''}`;},{undo:true});};

export const foodView=(state,tab)=>({today:dayTab,shake:shakeTab,menu:menuTab,shop:shopTab}[tab]||dayTab)();
