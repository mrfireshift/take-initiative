import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {monkAttackPlan,monkAttackChoices} from "../src/monkTurn.js";
import {WAR_PRIEST,warPriestPool} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {takeGroupRest,activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","e"],current:0,round:2};
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const setup=async(wis=3,other=false,domain="guerra")=>{
  const characterBuild=[{classId:"chierico",subclassId:"chierico-dominio-della-"+domain,level:1}];
  if (other) characterBuild.push({classId:"guerriero",level:5});
  await reset([token("b",{initiativeCard:{characterBuild,abilityModifiers:{wis}},attitude:"pc",inInitiative:true}),token("e",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
};
const attack=(monkMode,extra={})=>buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"miss",attackInstanceId:monkMode,monkMode,...extra});
const apply=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const choices=()=>monkAttackChoices(items[0],turn,sword).map(c=>c.id);
const uses=()=>meta("b").classFeatureState?.resources?.[warPriestPool.id]?.current;
test("CH7a · serve Attacco e un’arma, niente incantesimi né attivazione separata",async()=>{
  await setup();
  assert.ok(choices().includes("attack") && !choices().includes("priest"));
  await assert.rejects(activateClassFeature({sourceId:"b",featureId:WAR_PRIEST}),/Attacchi/);
  await apply(attack("attack"));
  assert.ok(choices().includes("priest"));
  for (const bad of [{spellAttack:true},{save:"dex"},{breath:true}])
    assert.ok(monkAttackPlan(items[0],turn,{...sword,...bad},"priest").reason);
  await setup(3,false,"vita");
  assert.ok(!choices().includes("priest") && !choices().includes("attack"));
});
test("CH7a · un uso anche sul mancato, Annulla e Attacco Extra indipendenti",async()=>{
  await setup(3,true);
  await apply(attack("attack"));
  await apply(attack("priest"));
  assert.equal(uses(),2);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"priest");
  assert.ok(!choices().includes("priest") && choices().includes("attack"));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(uses() ?? 3,3);
  assert.ok(choices().includes("priest"));
});
test("CH7a · minimo uno. Solo riposo lungo",async()=>{
  await setup(-2);
  await apply(attack("attack"));
  await apply(attack("priest"));
  assert.equal(uses(),0);
  await takeGroupRest({sourceIds:["b"],longRest:false});
  assert.equal(uses(),0);
  await takeGroupRest({sourceIds:["b"],longRest:true});
  assert.equal(uses(),1);
});
