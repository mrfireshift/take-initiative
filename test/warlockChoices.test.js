import test from "node:test";
import assert from "node:assert/strict";
import { ARCANUM, arcanumPoolId } from "../src/warlockOptions.js";
import { sanitizeSpellbook } from "../src/spellbookCore.js";
import { speciesSpellActionId, speciesSpellCast, planSpeciesSpellCost } from "../src/speciesInnateSpellCore.js";
import { chainsTarget, chainsPool } from "../src/warlockTargets.js";
import { planClassFeatureStateMutations } from "../src/classFeatureStateMutationCore.js";

test("W6: Arcano esplicito, multiclasse, rimozione e sostituzione senza recupero", () => {
  const card = { characterBuild:[{classId:"warlock",level:12},{classId:"mago",level:1}],
    enabledClassFeatureIds:[ARCANUM], classFeaturesConfigured:true };
  const spells = ["circle-of-death","eyebite","finger-of-death"];
  const resources = { [arcanumPoolId(6)]: {current:0,maximum:1} };
  const cast = spellId => speciesSpellCast({card,resources,spellId,actionId:speciesSpellActionId(ARCANUM)});
  card.spellbook = {spellIds:[spells[0]]};
  assert.equal(cast(spells[0]),null);
  card.characterBuild.pop();
  card.spellbook = {spellIds:spells};
  assert.equal(cast(spells[0]),null);
  for (const id of spells.slice(0,2)) {
    card.spellbook = sanitizeSpellbook({spellIds:spells,pact:{arcana:{6:id}}});
    assert.ok(cast(id));
    assert.equal(planSpeciesSpellCost({cast:cast(id),card,resources}).exhausted,true);
    assert.equal(cast(spells.find(s=>s!==id)),null);
  }
  card.spellbook.spellIds = [spells[0]];
  assert.equal(cast(spells[0]),null);
});

test("W6: Catene verifica il tipo, l’identità e i conflitti nel comando, fino al riposo lungo", () => {
  const source = {id:"w",metadata:{m:{}}};
  const plan = operations => planClassFeatureStateMutations([source],operations,{metadataKey:"m"});
  const check = (id,type,resources={}) => chainsTarget("w",id,{creatureType:type},resources);
  assert.match(check("a","umanoide").error,/celestiale/);
  assert.ok(check("a","").confirm);
  for(const type of ["celestiale","fiend","elementale"]) assert.ok(check("a",type).operation);
  const a=check("a","fiend").operation, b=check("b","fiend").operation;
  assert.equal(plan([a,a]).status,"conflict");
  assert.notEqual(plan([a,b]).status,"conflict");
  assert.match(check("a","fiend",{[a.pool.id]:{current:0}}).error,/riposo lungo/);
  assert.equal(chainsPool(a.pool.id).refresh[0].event,"riposo_lungo");
  assert.equal(chainsPool("altra"),null);
  const reset = {type:"class-feature:reset-resources",sourceId:"w",pools:[a.pool],poolIds:[a.pool.id]};
  assert.notEqual(plan([a,reset,a]).status,"conflict");
});
