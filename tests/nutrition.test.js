import test from 'node:test';
import assert from 'node:assert/strict';
import {bodyFat,bmr,targets,mealPlan,shoppingList,dayTotals,validateNutrition,emptyNutrition} from '../src/nutrition.js';
import {foodById,FOODS} from '../src/foods.js';
const man={...emptyNutrition(),sex:'m',height:'180',weight:'90',age:'30',activity:'1.55',goalWeight:'80',rate:'0.5'};
test('banana is 105 kcal and daily totals add up',()=>{
  assert.equal(foodById('muz').kcal,105);
  const t=dayTotals([{f:'muz',q:2},{f:'yumurta',q:3}]);assert.equal(Math.round(t.kcal),105*2+72*3);
});
test('food list is unique and macros roughly match calories',()=>{
  assert.equal(new Set(FOODS.map(f=>f.id)).size,FOODS.length);
  for(const f of FOODS){const est=f.p*4+f.c*4+f.f*9;assert.ok(Math.abs(est-f.kcal)<=Math.max(25,f.kcal*0.25),f.id+' '+est+' vs '+f.kcal);}
});
test('BMR, deficit target and body-fat estimate are sane',()=>{
  assert.equal(Math.round(bmr(man)),1880);
  const t=targets(man);assert.equal(t.dir,'lose');assert.ok(t.kcal<t.tdee&&t.kcal>=1500);assert.ok(t.weeks>10);
  const bf=bodyFat(man);assert.ok(bf.percent>15&&bf.percent<30);
  const navy=bodyFat({...man,waist:'92',neck:'39'});assert.equal(navy.method,'Metre (ABD Donanması)');assert.ok(navy.percent>10&&navy.percent<30);
});
test('safety: floors, minors and underweight goals never get a deficit',()=>{
  const small={...emptyNutrition(),sex:'f',height:'160',weight:'55',age:'30',activity:'1.2',goalWeight:'50',rate:'0.75'};assert.ok(targets(small).kcal>=1200);
  const teen=targets({...man,age:'16'});assert.equal(teen.dir,'maintain');
  const thin=targets({...man,goalWeight:'55'});assert.equal(thin.dir,'maintain');assert.ok(thin.notes.length);
});
test('gain goal adds calories and plan lands near target',()=>{
  const t=targets({...man,weight:'65',goalWeight:'72'});assert.equal(t.dir,'gain');assert.ok(t.kcal>t.tdee);
  const plan=mealPlan(t.kcal,7);assert.equal(plan.length,7);
  for(const d of plan)assert.ok(Math.abs(d.kcal-t.kcal)<t.kcal*0.2,d.kcal+' vs '+t.kcal);
  const list=shoppingList(plan);assert.ok(Object.keys(list).length>=3);
});
test('nutrition validation rejects bad foods and keeps clean data',()=>{
  assert.deepEqual(validateNutrition(undefined),emptyNutrition());
  assert.throws(()=>validateNutrition({log:{'2026-12-01':[{f:'nope',q:1}]}}));
  assert.throws(()=>validateNutrition({height:'5'}));
  const ok=validateNutrition({...man,log:{'2026-12-01':[{f:'muz',q:1}]},checked:{muz:true}});assert.deepEqual(validateNutrition(ok),ok);
});
