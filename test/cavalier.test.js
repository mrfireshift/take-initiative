import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { classFeatureResourceStatus,getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { hasReactionUsed } from "../src/reactionTrackerCore.js";
const {planReactionFeatureSpend,useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {buildPcAttackMutation,pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const knight="guerriero-cavaliere-errante";
const charge=knight+"-carica-feroce",ward=knight+"-manovra-protettrice",skill=knight+"-competenza-bonus";
const sword={id:"sword",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",
  components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const card=(level=18,more=[])=>({characterBuild:[{classId:"guerriero",subclassId:knight,level}],abilityModifiers:{str:4,con:2},
  enabledClassFeatureIds:[skill,charge,ward,...more],classFeaturesConfigured:true,quickActions:[sword]});
const turn={order:["f","t","u"],current:0,round:2};
async function scene(profile=card(),overrides={}) {
  await reset([token("f",{initiativeCard:profile,inInitiative:true,attitude:"pc",...overrides}),
    token("t",{attitude:"enemy",inInitiative:true}),token("u",{attitude:"ally",inInitiative:true,initiativeCard:{armorClass:15}})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const args=(extra={})=>({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"hit",componentAmounts:{c1:3},attackInstanceId:"sword",...extra});
const attack=extra=>buildPcAttackMutation(args(extra));
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const pills=id=>meta(id).conditions?.instances?.filter(c=>c.active!==false)||[];

test("G7a · una competenza e Carica Feroce una volta nel proprio turno, CD di Forza",async()=>{
  assert.equal(classChoiceStatus(card(3,[skill+"-storia"])).get(skill).count,1);
  await scene();
  const option=extra=>pcAttackActivationOptions(args(extra)).find(o=>o.id===charge);
  assert.equal(option().save.dc,18);
  assert.equal(option({turnState:{...turn,current:1}}).available,false);
  await apply(attack({activations:[{id:charge,saveOutcome:"failed"}]}));
  assert.equal(pills("t")[0].condition,"Prono");
  assert.equal(option().available,false);
  await undo();
  await apply(attack({attackInstanceId:"passed",activations:[{id:charge,saveOutcome:"passed"}]}));
  assert.equal(pills("t").length,0);
  assert.equal(option().available,false);
});
test("G7a · Manovra Protettrice, minimo uno, d8 alla CA ed esaurimento anche se evita il colpo",async()=>{
  const count=()=>classFeatureResourceStatus(getClassFeatureDefinition(ward),meta("f").initiativeCard,meta("f").classFeatureState).entries[0]?.current;
  await scene({...card(),abilityModifiers:{con:-1}});
  assert.equal(count(),1);
  const {wardingArmor}=await import("../src/wardingManeuver.js");
  assert.equal(wardingArmor(items[2],6),21);
  assert.equal(wardingArmor(items[2],9),null);
  const use=()=>useReactionFeature({sourceId:"f",featureId:ward,visualTargetIds:["u"]});
  const result=await use();
  assert.ok(result.ok,result.message);
  assert.equal(count(),0);
  assert.ok(hasReactionUsed(meta("f").conditions));
  await undo();
  assert.equal(count(),1);
  await scene();
  const spend=planReactionFeatureSpend({reactorItem:items[0],reaction:{featureId:ward,reactionId:"warding-maneuver",targetId:"u"},initiativeState:turn});
  assert.equal(spend.ok,true);
  await apply({operations:spend.operations,options:{commandId:"ward",kind:"pc-attack",sourceId:"f",targetIds:["f"]}});
  assert.equal(count(),1);
  assert.ok(hasReactionUsed(meta("f").conditions));
});
