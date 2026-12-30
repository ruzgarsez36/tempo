// Small markup helpers shared by every screen.
import {icon} from './icons.js';
export {icon};
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const num=(n,digits=0)=>Number(n).toLocaleString('tr-TR',{maximumFractionDigits:digits});
export const bar=(percent,tone='',label='')=>`<span class="bar ${tone}" ${label?`role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.max(0,Math.min(100,percent)))}"`:''}><i style="width:${Math.max(0,Math.min(100,percent))}%"></i></span>`;
/** act(name, argument) → attributes picked up by the click handler in app.js */
export const act=(name,arg)=>`data-act="${name}"${arg===undefined?'':` data-arg="${esc(arg)}"`}`;
export const button=(label,name,{arg,tone='soft',ico='',wide=false,disabled=false,aria=''}={})=>`<button type="button" class="btn ${tone}${wide?' wide':''}" ${act(name,arg)} ${disabled?'disabled':''} ${aria?`aria-label="${esc(aria)}"`:''}>${ico?icon(ico):''}<span>${label}</span></button>`;
export const iconButton=(ico,name,aria,arg,cls='')=>`<button type="button" class="iconbtn ${cls}" ${act(name,arg)} aria-label="${esc(aria)}">${icon(ico)}</button>`;
export const segments=(items,current,name)=>`<div class="tabs" role="tablist">${items.map(([id,label])=>`<button type="button" role="tab" aria-selected="${id===current}" class="${id===current?'on':''}" ${act(name,id)}>${label}</button>`).join('')}</div>`;
export const head=(title,extra='')=>`<div class="head"><h2>${title}</h2>${extra}</div>`;
/** One tappable line of a list. */
export const line=({name,arg,ico='',lead='',title,sub='',end='',cls=''})=>`<button type="button" class="line ${cls}" ${act(name,arg)}>${lead||(ico?`<span class="lead">${icon(ico)}</span>`:'')}<span class="txt"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</span>${end||icon('chevron-right','go')}</button>`;
export const field=(label,control,hint='')=>`<label class="field"><span>${label}</span>${control}${hint?`<small>${hint}</small>`:''}</label>`;
export const options=(items,current)=>items.map(([value,label])=>`<option value="${esc(value)}" ${String(value)===String(current)?'selected':''}>${esc(label)}</option>`).join('');
export const empty=(title,text,action='')=>`<div class="empty"><b>${title}</b><p>${text}</p>${action}</div>`;
