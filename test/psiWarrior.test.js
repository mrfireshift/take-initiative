import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { classFeatureResourceStatus } from "../src/classFeatureCatalog.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {planReactionFeatureSpend}=await import("../src/reactionFeatureRuntime.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const psi="guerriero-guerriero-psionico", power=psi+"-potere-psionico", dice=power+"-usi",
  field=power+"-campo-protettivo", mind=psi+"-scudo-mentale";
const card=(level,int=3)=>({characterBuild:[{classId:"guerriero",subclassId:psi,level}],
  abilityModifiers:{int},classFeaturesConfigured:true,enabledClassFeatureIds:[power,field,mind]});
const turn={order:["f","t","u"],current:0,round:2},stateKey="com.thebigpicture.initiative/state",off={...turn,current:1};
async function scene(level,extras={}) {
  await reset([token("f",{initiativeCard:card(level),hp:18,hpMax:40,inInitiative:true,attitude:"pc",...extras}),
    token("t",{hp:42,hpMax:42,attitude:"enemy",inInitiative:true}),token("u",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[stateKey]:turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const current=(poolId=dice)=>classFeatureResourceStatus({resourceCosts:[{poolId,amount:1}]},
  meta("f").initiativeCard,meta("f").classFeatureState).entries[0].current;
const fieldPlan=(die,amount)=>planReactionFeatureSpend({reactorItem:items[0],initiativeState:turn,operationId:"field",
  reaction:{featureId:field,reactionId:"protective-field",die,amount,targetId:"u"}});
const use=id=>runtime.usePsiPower("f",id);
test("G9e · Campo, soglie da Guerriero e riduzione minima, bersaglio anche ostile a 9 m",async()=>{
  for (const [level,size] of [[3,6],[5,8],[11,10],[17,12]]) {
    const c=card(level);
    c.characterBuild.push({classId:"mago",level:3});
    await scene(level,{initiativeCard:c});
    assert.ok(fieldPlan(size,size+3).ok);
    assert.ok(!fieldPlan(size+1,size+4).ok);
    assert.ok(!fieldPlan(size,size+2).ok);
  }
  await scene(3,{initiativeCard:card(3,-3)});
  assert.ok(fieldPlan(1,1).ok);
  const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
  const offered=d=>reactionPromptCandidates({event:{trigger:"damage",attackerId:"t",targetIds:["u"]},items,state:off,
    distance:()=>d}).some(c=>c.featureId===field);
  assert.ok(offered(9));
  assert.ok(!offered(9.1));
});
test("G9e · recupero, azione bonus, Annulla e riposi distinti",async()=>{
  await scene(3);
  assert.equal(current(),4);
  await assert.rejects(use(power));
  requireAppliedEffectsMutation(await runEffectsMutation(fieldPlan(3,6).operations,{kind:"class-feature",targetIds:["f"]}));
  assert.equal(current(),3);
  await sdk.scene.setMetadata({[stateKey]:off});
  await assert.rejects(use(power));
  await sdk.scene.setMetadata({[stateKey]:turn});
  await use(power);
  assert.equal(current(),4);
  assert.equal(meta("f").pcAttackState.monkTurn.bonus,"recover");
  assert.equal(current(power+"-recupero"),0);
  await undo();
  assert.equal(current(),3);
  assert.ok(!meta("f").pcAttackState?.monkTurn?.bonus);
  await use(power);
  await runtime.shortRestClassFeatureResources("f");
  assert.equal(current(power+"-recupero"),1);
});
test("G9e · Scudo Mentale termina tutti e soli i due effetti all'inizio del proprio turno",async()=>{
  const conditions={instances:["Affascinato","Spaventato","Prono"].map((condition,i)=>({condition,id:"p"+i,active:true}))};
  await scene(10,{conditions});
  await sdk.scene.setMetadata({[stateKey]:off});
  await assert.rejects(use(mind));
  await sdk.scene.setMetadata({[stateKey]:turn});
  await use(mind);
  assert.deepEqual(meta("f").conditions.instances.filter(c=>c.active!==false).map(c=>c.condition),["Prono"]);
  assert.equal(current(),7);
  await assert.rejects(use(mind));
  await undo();
  assert.equal(current(),8);
  assert.equal(meta("f").conditions.instances.length,3);
  await use(mind);
  await runtime.shortRestClassFeatureResources("f");
  assert.equal(current(),7);
  await runtime.resetClassFeatureResources("f");
  assert.equal(current(),8);
});
