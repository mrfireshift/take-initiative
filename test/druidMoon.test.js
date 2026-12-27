import test from "node:test";
import assert from "node:assert/strict";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {THOUSAND_FORMS} from "../src/druidOptions.js";
import {pcAttackFeatureSpellRequest} from "../src/pcAttackFeatureSpellCore.js";
import {pcAttackFeatureForm} from "../src/pcAttackFeatureFormCore.js";
import {pcAttackPickerEntries} from "../src/pcAttackPickerCore.js";
import {planSpeciesSpellCost} from "../src/speciesInnateSpellCore.js";
import {beastSpells} from "../src/druidCasting.js";
const moon=level=>({characterBuild:[{classId:"druido",level,subclassId:"druido-circolo-della-luna"}],abilityModifiers:{wis:4,cha:-1}});
const ask=card=>pcAttackFeatureSpellRequest({featureId:THOUSAND_FORMS,sourceId:"d",spellId:"alter-self",card});
test("DR3b · Mille Forme dal 14°, su di sé senza slot e senza aggiunta al libro",()=>{
  assert.ok(ask(moon(13)).error);
  const card=moon(14);
  const form=pcAttackFeatureForm(getClassFeatureDefinition(THOUSAND_FORMS),{},{card,sourceId:"d"});
  assert.equal(form.kind,"feature-spell");
  assert.ok(!form.disabledReason);
  const {request,cast}=ask(card);
  assert.deepEqual(request.targetIds,["d"]);
  assert.equal(request.slotSource,"none");
  assert.equal(request.slotLevel,2);
  assert.equal(cast.ability,"wis");
  assert.match(cast.label,/Druido/);
  const cost=pc=>planSpeciesSpellCost({cast,sourceId:"d",card:pc});
  assert.equal(cost(card).operation,null);
  assert.equal(cost(card).slotLevel,2);
  assert.equal(cost(card).exhausted,false);
  assert.equal(cost(moon(13)).exhausted,true);
  assert.equal(cost({...card,classFeaturesConfigured:true,enabledClassFeatureIds:[]}).exhausted,true);
  assert.equal(cost({...card,characterBuild:[{classId:"druido",level:20,subclassId:"druido-circolo-della-terra"}]}).exhausted,true);
});
test("DR3b · Mille Forme usa Incantesimi Bestiali dal 18° e resta separata dalla supplica",()=>{
  for(const level of [14,17,18,20]){
    const card=moon(level);
    const grantedActions=[];
    grantedActions.transformation={canCast:level>=18,beastLevel:level>=18?level:undefined};
    const has=opts=>pcAttackPickerEntries(card,opts).some(e=>e.tab==="spells" && e.featureId===THOUSAND_FORMS);
    assert.ok(has({}));
    assert.equal(has({grantedActions}),level>=18);
    assert.equal(!beastSpells(card,level)("alter-self"),level>=18);
  }
  assert.ok(beastSpells({characterBuild:[{classId:"warlock",level:2},{classId:"druido",level:18}]},18)("alter-self"));
});
