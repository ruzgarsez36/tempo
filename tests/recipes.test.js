import test from 'node:test';
import assert from 'node:assert/strict';
import {shakeEntries,shakeTotals,shakePortions} from '../src/recipes.js';
import {validateNutrition} from '../src/nutrition.js';
test('shake totals match the recipe',()=>{
  const t=shakeTotals();assert.equal(Math.round(t.kcal),913);assert.equal(Math.round(t.p),50);
  assert.equal(Math.round(shakeTotals(true).kcal),1018);
});
test('two halves equal one shake and survive storage validation',()=>{
  const log=[...shakeEntries(0.5),...shakeEntries(0.5,true)];
  assert.equal(shakePortions(log),1);
  const saved=validateNutrition({log:{'2026-12-30':log}});
  assert.deepEqual(saved.log['2026-12-30'],log);
  assert.equal(shakePortions([{f:'commandwhey',q:1}]),0);
});
