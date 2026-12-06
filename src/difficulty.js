// Program difficulty -> session XP. Volume, movement level and muscle-group range all count.
const LEVEL_W={'Başlangıç':1,'Orta':1.25,'İleri':1.5};
const EQUIP_W={Barbell:1.2,'Dambıl':1.1,Makine:.95};
export function programRating(program,exById){
  const items=(program?.exercises||[]).map(p=>({p,e:exById(p.id)})).filter(x=>x.e);
  const sets=items.reduce((n,{p})=>n+(Number(p.sets)||0),0);
  const volume=items.reduce((n,{p,e})=>n+(Number(p.sets)||0)*(LEVEL_W[e.level]||1)*(EQUIP_W[e.equipment]||1),0);
  const groups=new Set(items.map(({e})=>e.group)).size;
  const xp=items.length?Math.max(80,Math.min(320,Math.round(50+volume*5+groups*10))):0;
  const label=xp<120?'Hafif':xp<200?'Orta':'Yoğun';
  return {xp,label,sets,groups,moves:items.length};
}
