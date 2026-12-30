// Görev düğmeleri: tek dokunuşla tamamlanır, ödül kendiliğinden verilir.
import {app,actions,forms,commit,openSheet,closeSheet} from './app.js';
import {dateKey} from './dates.js';
import {questsFor,recordFact,claimQuest} from './hunter.js';
import {esc} from './ui.js';
/** Marks a quest as done and pays it. Quietly ignores quests that are already paid. */
export function claim(id,note='',quiet=false){
  const day=dateKey(),q=questsFor(app.state,day).find(q=>q.id===id);
  if(!q||q.claimed||q.blocked||q.locked)return;
  commit(s=>{recordFact(s.hunter,day,id,note);return claimQuest(s,day,id);},r=>`${q.name} tamam  +${r.earned} XP`,{quiet});
}
actions.quest=id=>{
  const q=questsFor(app.state,dateKey()).find(q=>q.id===id);if(!q)return;
  if(id==='guide'){actions.go('training/library');return;}
  if(!q.note){claim(id);return;}
  openSheet({title:q.name,view:()=>`<p class="lead-text">${esc(q.text)}</p><form id="note-form" data-form="note"><label class="field"><span>Bugünün notu</span><textarea name="note" rows="4" minlength="10" maxlength="400" required></textarea></label></form>`,
    foot:()=>`<button type="submit" form="note-form" class="btn go wide"><span>Kaydet, +${q.xp} XP</span></button>`});
};
forms.note=f=>{const note=String(f.get('note'));closeSheet();claim('side',note);};
actions['rest-day']=()=>openSheet({title:'Bugün dinlen',view:()=>'<p class="lead-text">Ana görevin dinlenme olarak sayılır, serin bozulmaz. Fikrini değiştirip antrenman yaparsan aradaki XP farkı eklenir.</p>',
  foot:()=>'<button type="button" class="btn soft" data-act="close-sheet"><span>Vazgeç</span></button><button type="button" class="btn go" data-act="rest-confirm"><span>Dinleniyorum</span></button>'});
actions['rest-confirm']=()=>{closeSheet();commit(s=>{recordFact(s.hunter,dateKey(),'rest');},'Bugün dinlenme günü.');};
