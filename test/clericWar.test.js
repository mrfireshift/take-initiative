import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {monkAttackPlan,monkAttackChoices} from "../src/monkTurn.js";
import {WAR_BLESSING,WAR_PRIEST,warPriestPool} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {takeGroupRest,activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
const channel="chierico-incanalare-divinita-usi";
test("CH7b · +10 prima dell’esito, distanza dall’attaccante, una sola reazione e riserva condivisa",async()=>{
  const characterBuild=[{classId:"chierico",level:6,subclassId:"chierico-dominio-della-guerra"},
    {classId:"paladino",level:3,subclassId:"paladino-giuramento-di-devozione"}];
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    token("a",{attitude:"ally",inInitiative:true}),token("e",{attitude:"enemy",inInitiative:true})]);
  const state={order:["a","e","c"],round:1,current:0};
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  const offers=(meters=9,extra={})=>reactionCandidates({trigger:"targeted",attackerId:"a",targetIds:["e"],attackRoll:true,...extra},
    {state,items,distance:(r,t)=>t.id==="a"?meters:30}).candidates.filter(c=>c.featureId===WAR_BLESSING);
  assert.deepEqual(offers()[0]?.targetIds,["a"]);
  assert.equal(offers(10).length,0);
  assert.equal(offers(9,{trigger:"hit"}).length,0);
  assert.equal(offers(9,{attackRoll:false}).length,0);
  const grant=(spendReaction=true)=>activateClassFeature({sourceId:"c",featureId:WAR_BLESSING,targetIds:["a"],mode:"attack-roll",spendReaction});
  await assert.rejects(grant(false),/reazione/);
  await grant();
  for (const id of [channel,"paladino-incanalare-divinita-usi"])
    assert.equal(meta("c").classFeatureState.resources[id].current,1);
  assert.equal(offers().length,0);
  await assert.rejects(grant(),/reazione/i);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(offers().length,1);
  assert.equal(meta("c").classFeatureState?.resources?.[channel]?.current ?? 2,2);
});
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
  const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  assert.equal(pcAttackFeatureForm(getClassFeatureDefinition(WAR_PRIEST)).kind,"reference");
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
