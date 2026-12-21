import test from "node:test";
import assert from "node:assert/strict";
import { derivedCharacterStats } from "../src/characterDerivedStatsCore.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { planClassFeatureStateMutations } from "../src/classFeatureStateMutationCore.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { diseaseImmune, creatureConditionImmunities, classFeaturePassiveDamageDefenses } from "../src/damageDefensesCore.js";
import { speciesSpellCast, speciesSpellActionId, planSpeciesSpellCost } from "../src/speciesInnateSpellCore.js";
import { stillnessChoices, monkHighLevelOperation } from "../src/monkDefenseCore.js";
import { STILLNESS, DIAMOND, EMPTY_BODY, PERFECT } from "../src/monkOptions.js";

const metadataKey="com.thebigpicture.initiative/meta", pool="monaco-punti-ki";
const card=level=>({characterBuild:[{classId:"monaco",level}], classFeaturesConfigured:true,
  abilityModifiers:{str:0,dex:0,con:0,int:0,wis:0,cha:0},
  enabledClassFeatureIds:[STILLNESS,DIAMOND,EMPTY_BODY,PERFECT,"monaco-ki","monaco-purezza-del-corpo"]});
const item=(level,current,instances=[])=>({id:"m",metadata:{[metadataKey]:{initiativeCard:card(level),
  conditions:{instances},classFeatureState:{resources:{[pool]:{current}}}}}});
const execute=(actor,...ops)=>planClassFeatureStateMutations([actor],ops,{metadataKey});

test("M8 · Mente Lucida rimuove solo la fonte scelta",()=>{
  const instances=["Affascinato","Spaventato","Affascinato","Stordito","Spaventato"].map((condition,i)=>({
    id:"c"+i,condition,sourceId:"s"+i,active:i!==4}));
  const actor=item(7,1,instances);
  assert.deepEqual(stillnessChoices(actor).map(c=>c.id),["c0","c1","c2"]);
  const op=monkHighLevelOperation(actor,STILLNESS,"c2");
  const plan=buildEffectsMutationPlan([{id:"m",conditions:instances}],[op]);
  assert.deepEqual(plan.states[0].conditions.map(c=>c.id),["c0","c1","c3","c4"]);
  for(const id of ["c3","c4","missing"]) assert.equal(monkHighLevelOperation(actor,STILLNESS,id),null);
  assert.equal(monkHighLevelOperation(item(6,1,instances),STILLNESS,"c2"),null);
});
test("M8 · malattie marcate, veleno e danni indipendenti",()=>{
  const profile=card(10);
  assert.equal(diseaseImmune(card(9)),false);
  assert.equal(diseaseImmune(profile),true);
  assert.equal(diseaseImmune({...profile,enabledClassFeatureIds:["monaco-ki"]}),false);
  assert.ok(creatureConditionImmunities(profile).includes("Avvelenato"));
  assert.ok(classFeaturePassiveDamageDefenses(profile).immunities.includes("poison"));
  const plan=buildEffectsMutationPlan([{id:"m",conditions:[],diseaseImmune:true}],
    [{mechanics:{disease:true}},{mechanics:{contagionDiseaseId:"fever"}},{effectId:"contagion-test"},{}].map((options,i)=>({
      type:"condition:add",targetIds:["m"],conditionName:"Effetto",instanceIds:{m:"c"+i},options})));
  assert.deepEqual(plan.states[0].conditions.map(c=>c.id),["c3"]);
});
test("M8 · Anima Adamantina, sei TS senza doppia competenza e secondo tiro a 1 ki",()=>{
  assert.equal(derivedCharacterStats(card(13)).proficientSaves.length,2);
  assert.deepEqual(Object.values(derivedCharacterStats(card(14)).savingThrows),[5,5,5,5,5,5]);
  assert.equal(monkHighLevelOperation(item(13,1),DIAMOND),null);
  assert.equal(monkHighLevelOperation(item(14,0),DIAMOND),null);
  const op=monkHighLevelOperation(item(14,1),DIAMOND);
  assert.equal(execute(item(14,1),op).results[0].state.resources[pool].current,0);
  assert.equal(execute(item(14,0),op).status,"conflict");
});
test("M8 · Corpo Vuoto tiene distinti i due costi e limita la proiezione al Monaco",()=>{
  const feature=getClassFeatureDefinition(EMPTY_BODY);
  assert.equal(feature.resourceCosts[0].amount,4);
  const resist=feature.effectPlan.damageDefenses.resistances;
  assert.equal(resist.length,12);
  assert.ok(!resist.includes("force"));
  const cast=(level,spellId="astral-projection")=>speciesSpellCast({actionId:speciesSpellActionId(EMPTY_BODY),spellId,card:card(level)});
  assert.equal(cast(17),null);
  assert.equal(cast(18,"fly"),null);
  assert.equal(cast(18).self,true);
  assert.equal(cast(18).slotLevel,9);
  const cost=current=>planSpeciesSpellCost({cast:cast(18),sourceId:"m",card:card(18),resources:{[pool]:{current}}});
  assert.equal(cost(7).exhausted,true);
  assert.equal(cost(8).operation.adjustment.delta,-8);
});
test("M8 · Perfezione solo al 20° con zero ki, doppia conferma respinta",()=>{
  assert.equal(monkHighLevelOperation(item(19,0),PERFECT),null);
  assert.equal(monkHighLevelOperation(item(20,1),PERFECT),null);
  const op=monkHighLevelOperation(item(20,0),PERFECT);
  assert.equal(execute(item(20,0),op).results[0].state.resources[pool].current,4);
  assert.equal(execute(item(20,0),op,op).status,"conflict");
  assert.equal(execute(item(20,1),op).status,"conflict");
});
