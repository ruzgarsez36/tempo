// Local calendar helpers. A "date key" is always the device's own YYYY-MM-DD.
const two=n=>String(n).padStart(2,'0');
export const dateKey=(date=new Date())=>`${date.getFullYear()}-${two(date.getMonth()+1)}-${two(date.getDate())}`;
export const parseKey=key=>new Date(`${key}T12:00:00`);
export const weekdayOf=key=>parseKey(key).getDay();
export function addDays(key,n){const d=parseKey(key);d.setDate(d.getDate()+n);return dateKey(d);}
export const daysBetween=(from,to)=>Math.round((parseKey(to)-parseKey(from))/864e5);
/** The seven date keys of the week holding `key`, Monday first. */
export function weekDays(key){const start=addDays(key,-((weekdayOf(key)+6)%7));return Array.from({length:7},(_,i)=>addDays(start,i));}
export const DAY_SHORT=['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];
export const DAY_LONG=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
export const MONDAY_FIRST=[1,2,3,4,5,6,0];
export const fmtDate=(key,options={day:'numeric',month:'long',weekday:'long'})=>parseKey(key).toLocaleDateString('tr-TR',options);
/** "Bugün", "Yarın", "Dün" or the weekday, with the date once it is more than a week away. */
export function nearName(key,today=dateKey()){
  const n=daysBetween(today,key);
  if(n===0)return 'Bugün';if(n===1)return 'Yarın';if(n===-1)return 'Dün';
  return n>1&&n<7?DAY_LONG[weekdayOf(key)]:fmtDate(key,{day:'numeric',month:'long'});
}
