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
const hold=knight+"-mantenere-la-posizione",vigil=knight+"-difensore-vigile";
const off={...turn,current:1};
const vigilant=extra=>attack({turnState:off,vigilant:true,...extra});
test("G7b · Difensore Vigile usa la reazione speciale solo nel turno di un’altra creatura, lascia libera l’ordinaria",async()=>{
  const {resolveMovementProfile}=await import("../src/movementProfileCore.js");
  const {planReactionSpend}=await import("../src/reactionTrackerCore.js");
  await scene(card(18,[hold,vigil]));
  assert.throws(()=>vigilant({turnState:turn}),/Difensore/);
  assert.throws(()=>vigilant({useReaction:true}),/Difensore/);
  assert.throws(()=>vigilant({action:{...sword,range:"ranged"}}),/Difensore/);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":off});
  await apply(vigilant());
  assert.equal(resolveMovementProfile(9,pills("t")).speedMeters,0);
  assert.equal(pills("t")[0].expiry.actorId,"t");
  assert.equal(pills("f")[0].expiry.actorId,"t");
  assert.ok(!hasReactionUsed(meta("f").conditions));
  assert.ok(planReactionSpend({casterId:"f",conditions:meta("f").conditions,initiativeState:off}).alreadyUsed);
  assert.throws(()=>vigilant(),/Difensore/);
  await undo();
  assert.equal(pills("f").length+pills("t").length,0);
  await apply(vigilant({attackInstanceId:"miss",outcome:"miss",componentAmounts:{}}));
  assert.equal(pills("t").length,0);
  assert.throws(()=>vigilant(),/Difensore/);
});
test("G7b · reazione ordinaria nello stesso turno blocca la speciale, in un altro turno no",async()=>{
  const {reactionConditionOptions}=await import("../src/reactionTrackerCore.js");
  const used={id:"prior",condition:"Reazione usata",active:true,...reactionConditionOptions(off)};
  await scene(card(18,[hold,vigil]),{conditions:{instances:[used]}});
  assert.throws(()=>vigilant(),/Difensore/);
  assert.ok(vigilant({turnState:{...off,current:2}}));
  await scene(card(17,[hold,vigil]));
  assert.throws(()=>vigilant(),/Difensore/);
  assert.ok(attack({useReaction:true,turnState:off}).operations.some(o=>o.options?.effectId===hold));
  assert.ok(!attack({turnState:off}).operations.some(o=>o.options?.effectId===hold));
  await scene(card(18,[hold,vigil]),{conditions:{instances:[{id:"ready",condition:"Azione preparata",active:true}]}});
  assert.ok(!attack({turnState:off,useReaction:true}).operations.some(o=>o.options?.effectId===hold));
});
test("G7b · movimento di 1,5 m dentro la portata, avviso anche con reazione ordinaria già spesa",async()=>{
  const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
  const {movementReactionEvents}=await import("../src/opportunityAttackCore.js");
  const {reactionConditionOptions}=await import("../src/reactionTrackerCore.js");
  await scene(card(18,[hold,vigil]),{conditions:{instances:[{id:"old",condition:"Reazione usata",active:true,...reactionConditionOptions(turn)}]}});
  items[0].position={x:0,y:0};
  const move=y=>movementReactionEvents({mover:items[1],path:[{x:1,y:0},{x:1,y}],others:[items[0]],
    distance:(a,b)=>Math.max(Math.abs(a.position.x-b.position.x),Math.abs(a.position.y-b.position.y))*1.5});
  assert.deepEqual(move(0.5),[]);
  const [event]=move(1);
  assert.equal(event.trigger,"move-within");
  const options={triggers:{move:true},actors:{pcs:true,npcs:true}};
  assert.equal(reactionCandidates(event,{items,state:off,options}).candidates[0].reactorId,"f");
  assert.equal(reactionCandidates(event,{items,state:turn,options}).candidates.length,0);
});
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
