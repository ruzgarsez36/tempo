import test from 'node:test';
import assert from 'node:assert/strict';
import {SHAKE_DEFAULT,shakeItems,amountOf,withAmount,addItem,ownItem,shakeEntry,shakePortions,shakeSteps,shakeNotes} from '../src/recipes.js';
import {validateNutrition,emptyNutrition,dayTotals} from '../src/nutrition.js';
const kcal=x=>Math.round(dayTotals(x).kcal);
test('original recipe is kept as the default',()=>{
  const items=shakeItems(emptyNutrition());assert.deepEqual(items,SHAKE_DEFAULT);assert.equal(kcal(items),913);
  items[0].q=9;assert.equal(SHAKE_DEFAULT[0].q,1.5);
});
test('adding, removing and changing amounts changes the total',()=>{
  let x=addItem(shakeItems({}),{f:'muz',q:1});assert.equal(kcal(x),1018);
  x=addItem(x,{f:'muz',q:1});assert.equal(x.length,7);assert.equal(kcal(x),1123);
  x=x.filter(i=>i.f!=='muz');assert.equal(kcal(x),913);
  const oats=x.find(i=>i.f==='yulaf');assert.equal(amountOf(oats),50);
  const more=withAmount(oats,80);assert.equal(amountOf(more),80);assert.equal(kcal([more]),300);
  assert.equal(withAmount(oats,0),null);assert.equal(withAmount(oats,'abc'),null);
});
test('own ingredient uses label values per 100 g',()=>{
  const c=ownItem({name:'Kakao',grams:'20',kcal:'350',protein:'20'});assert.equal(kcal([c]),70);assert.equal(amountOf(c),20);
  assert.equal(ownItem({name:'x',grams:'20',kcal:'',protein:''}),null);
  assert.equal(ownItem({name:'x',grams:'20',kcal:'100',protein:'80'}),null);
});
test('logged shake is a snapshot; halves add up; storage round-trips',()=>{
  const items=addItem(shakeItems({}),ownItem({name:'Kakao',grams:'20',kcal:'350',protein:'20'})),e=shakeEntry(items,0.5);
  assert.equal(shakePortions([e,e]),1);assert.equal(kcal([e,e]),983);
  assert.equal(shakePortions([{f:'commandwhey',q:1,m:'shake'}]),1);assert.equal(shakePortions([{f:'commandwhey',q:1}]),0);
  const saved=validateNutrition({log:{'2026-12-30':[e]},shake:items});
  assert.deepEqual(saved.log['2026-12-30'],[e]);assert.deepEqual(saved.shake,items);assert.deepEqual(validateNutrition(saved),saved);
  assert.throws(()=>validateNutrition({shake:[{n:'x',u:'100 g',k:-5,q:1}]}));
});
test('steps and notes follow the ingredients',()=>{
  assert.match(shakeSteps(SHAKE_DEFAULT)[0],/Süt, Yulaf/);
  assert.ok(!shakeSteps([{f:'muz',q:1}]).join().includes('Süt'));
  assert.equal(shakeNotes(SHAKE_DEFAULT).length,0);assert.equal(shakeNotes([{f:'muz',q:1}]).length,1);
});
