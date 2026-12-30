// Draws every screen for several saves and days, and checks that each button leads somewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {app,start,actions,inputs,forms} from '../src/app.js';
import {emptyState,upgradeState,validateState} from '../src/store.js';
import {settleToday} from '../src/hunter.js';
import {installComebackPlan,syncWeeks} from '../src/comeback.js';
import {icon} from '../src/icons.js';
import {homeView} from '../src/views/home.js';
import {trainingView,TRAINING_TABS} from '../src/views/training.js';
import {foodView,FOOD_TABS} from '../src/views/food.js';
import {heroView} from '../src/views/hero.js';
import {settingsView} from '../src/views/settings.js';
import {dateKey,addDays} from '../src/dates.js';
import '../src/quests.js';
import '../src/workout.js';

const today=dateKey();
function saves(){
  const empty=emptyState();
  let n=0;const plan=installComebackPlan(emptyState(),()=>`p${++n}`,addDays(today,-9));
  Object.assign(plan.profile,{name:'<b>Ad</b>',age:'27',height:'190',weight:'74'});Object.assign(plan.nutrition,{goalWeight:'82'});plan.profile.waterGoal=2500;
  for(let d=-9;d<0;d++)for(const p of plan.programs)for(const e of p.weeks[0])if((d+20)%3===0){const k=`${addDays(today,d)}:${p.id}:${e.id}:0`;plan.completed[k]=true;plan.logs[k]={kg:20,reps:12};}
  plan.nutrition.log[today]=[{f:'yumurta',q:3},{n:'Kakao',u:'100 g',k:350,p:20,c:10,t:12,q:.2}];plan.nutrition.log[addDays(today,-1)]=[{f:'sut',q:1}];plan.water[today]=750;
  plan.events.push({id:'e1',title:'Yürüyüş',date:today,time:'19:00',programId:'',notify:true});
  plan.reminders.push({id:'r1',title:'Vitamin',type:'custom',enabled:true,mode:'daily',time:'09:00',days:[],date:'',startHour:8,endHour:22});
  return [empty,plan].map(s=>{upgradeState(s,today);syncWeeks(s,today);settleToday(s,today);return validateState(s);});
}
const screens=s=>[['home',homeView(s,today)],['hero',heroView(s,today)],['settings',settingsView(s)],...TRAINING_TABS.map(([id])=>[`training/${id}`,trainingView(s,id)]),...FOOD_TABS.map(([id])=>[`food/${id}`,foodView(s,id)])];
test('every screen draws for a new user and for a plan in progress',()=>{
  for(const s of saves()){start(s);const before=JSON.stringify(app.state);
    for(const [name,html] of screens(s)){
      assert.ok(html.length>80,name);assert.doesNotMatch(html,/undefined|NaN|\[object|>null<|Infinity/,name);assert.doesNotMatch(html,/<b>Ad<\/b>/,`${name}: names are escaped`);
      const open=(html.match(/<(section|div|button|details|ul|ol|form|label)\b/g)||[]).length,close=(html.match(/<\/(section|div|button|details|ul|ol|form|label)>/g)||[]).length;assert.equal(open,close,`${name}: unbalanced markup`);
    }
    assert.equal(JSON.stringify(app.state),before,'drawing must not change the save');}
});
const source=['src','src/views'].flatMap(dir=>readdirSync(dir).filter(f=>f.endsWith('.js')&&!/manifest|exercises|foods/.test(f)).map(f=>readFileSync(`${dir}/${f}`,'utf8'))).join('\n');
const names=(re,i=1)=>new Set([...source.matchAll(re)].map(m=>m[i]));
test('every button, field and form in the code has a handler',()=>{
  const main=new Set(['nav','tab','reload']);                       // registered in main.js, which needs a browser
  const used=new Set([...names(/\bact\('([\w-]+)'/g),...names(/data-act="([\w-]+)"/g),...names(/\bname:'([a-z][a-z0-9-]*)',(?:arg|ico|lead)\b/g),...names(/\bbutton\((?:[^(){}]|\{[^{}]*\}|\$\{[^{}]*\}|\([^()]*\))*?,'([a-z][\w-]+)'(?=[,)])/g),...names(/\biconButton\([^,]+,'([\w-]+)'/g)]);
  for(const name of used)assert.ok(actions[name]||main.has(name),`no action "${name}"`);
  for(const name of names(/data-(?:input|change)="([\w-]+)"/g))assert.ok(inputs[name],`no input "${name}"`);
  for(const name of names(/data-form="([\w-]+)"/g))assert.ok(forms[name],`no form "${name}"`);
  assert.ok(used.size>60);
});
test('every icon used in the code is in the icon file',()=>{
  const used=new Set([...names(/\bicon\('([\w-]+)'/g),...names(/\bico(?:n)?:'([\w-]+)'/g),...names(/\biconButton\('([\w-]+)'/g)]);
  for(const name of used)assert.ok(/<svg[^>]*>.+<\/svg>/.test(icon(name)),`missing icon "${name}"`);
});
