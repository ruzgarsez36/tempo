import {exerciseHistory,trainedExercises,workoutDays} from './progress.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>`<i data-lucide="${n}"></i>`;
const num=n=>n.toLocaleString('tr-TR',{maximumFractionDigits:1});
const day=(d,o={day:'numeric',month:'short'})=>new Date(`${d}T12:00:00`).toLocaleDateString('tr-TR',o);
function chart(points,unit){
  const w=320,h=130,p=14,values=points.map(x=>x.value),min=Math.min(...values),max=Math.max(...values),span=max-min||1;
  const xy=points.map((x,i)=>[points.length===1?w/2:p+i*(w-2*p)/(points.length-1),max===min?h/2:h-p-(x.value-min)/span*(h-2*p)]);
  return `<svg class="progress-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${num(values[0])} ${unit} değerinden ${num(values.at(-1))} ${unit} değerine gelişim"><polyline points="${xy.map(v=>v.join(',')).join(' ')}"/>${xy.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</svg><div class="chart-range"><span>${day(points[0].date)}</span><span>En düşük ${num(min)} · En yüksek ${num(max)} ${unit}</span><span>${day(points.at(-1).date)}</span></div>`;
}
export function progressView(state,nameOf,chosen){
  const ids=trainedExercises(state),days=workoutDays(state);
  if(!days.length)return `<section class="card empty-progress"><h2>Henüz kayıt yok.</h2><p class="muted">Bir antrenman başlat, setlerine kilo ve tekrar gir. Gelişimin burada görünecek.</p><button class="button primary" data-go="programs">${icon('dumbbell')}Antrenmanlara git</button></section>`;
  const id=ids.includes(chosen)?chosen:ids[0];
  let detail='';
  if(id){
    const history=exerciseHistory(state,id),weighted=history.some(x=>x.maxKg>0),unit=weighted?'kg':'tekrar / süre';
    const points=history.slice(-20).map(x=>({date:x.date,value:weighted?x.maxKg:x.maxReps}));
    const best=Math.max(...history.map(x=>weighted?x.maxKg:x.maxReps));
    detail=`<section class="card"><label>Hareket<select id="progress-exercise">${ids.map(x=>`<option value="${esc(x)}" ${x===id?'selected':''}>${esc(nameOf(x))}</option>`).join('')}</select></label><p class="record-line">${icon('trophy')}Rekorun: <strong>${num(best)} ${unit}</strong></p>${chart(points,unit)}<ul class="session-list">${history.slice(-8).reverse().map(x=>`<li><span>${day(x.date)}</span><span>${x.sets.map(s=>s.kg?`${num(s.kg)}×${num(s.reps)}`:num(s.reps)).join(' · ')}</span></li>`).join('')}</ul></section>`;
  }
  return `<div class="progress-layout">${detail}<section class="card"><h2>Antrenman geçmişi</h2><ul class="session-list">${days.slice(0,30).map(d=>`<li><span>${day(d.date,{day:'numeric',month:'long',weekday:'short'})}<small>${d.exercises.map(x=>esc(nameOf(x))).join(', ')}</small></span><span>${d.sets} set${d.volume?` · ${num(d.volume)} kg hacim`:''}</span></li>`).join('')}</ul></section></div>`;
}
