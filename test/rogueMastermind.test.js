import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,sdk,history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { reactionPromptCandidates } from "../src/reactionPromptView.js";
import { hasReactionUsed } from "../src/reactionTrackerCore.js";
const {useRedirect}=await import("../src/reactionFeatureRuntime.js");
test.after(cleanup);
const sub="ladro-pianificatore",featureId=sub+"-fuorviare";
const state={order:["a","r","v"],current:0,round:2};
const event={trigger:"targeted",attackerId:"a",targetIds:["r"],range:"ranged",attackRoll:true};
const offer=(meters=1.5,change={})=>reactionPromptCandidates({event:{...event,...change},items,state,distance:()=>meters},"before")
  .find(c=>c.reactionId==="misdirection");
async function scene(level=13){
  const card={characterBuild:[{classId:"ladro",level,subclassId:sub}]};
  await reset([token("r",{hp:22,inInitiative:true,attitude:"pc",initiativeCard:card}),
    token("a",{hp:20,inInitiative:true,attitude:"enemy"}),token("v",{hp:31,inInitiative:true,attitude:"ally"})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
}
test("L7c · Fuorviare solo prima del tiro per colpire, copertura entro 1,5 m",async()=>{
  await scene(12);
  assert.equal(offer(),undefined);
  await scene();
  assert.equal(offer(null),undefined);
  assert.equal(offer(1.6),undefined);
  assert.equal(offer(1.5,{attackRoll:false}),undefined);
  assert.equal(offer(1.5,{trigger:"miss"}),undefined);
  assert.equal(offer(1.5,{trigger:"hit"}),undefined);
  assert.deepEqual(offer().redirectTargets.map(t=>t.id),["v"]);
  assert.equal(offer(1.5,{range:"melee"}).featureId,featureId);
});
test("L7c · controlla di nuovo al clic, spende solo la reazione del Ladro e permette Annulla",async()=>{
  await scene();
  const api={...sdk,scene:{...sdk.scene,grid:{getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})}}};
  const candidate={...offer(),redirectId:"v"};
  items[2].position.x=900;
  assert.equal((await useRedirect(candidate,api)).ok,false);
  items[2].position.x=150;
  const result=await useRedirect(candidate,api);
  assert.ok(result.ok,result.message);
  assert.equal(hasReactionUsed(meta("r").conditions),true);
  assert.deepEqual([meta("r").hp,meta("v").hp],[22,31]);
  assert.equal((await useRedirect(candidate,api)).ok,false);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(hasReactionUsed(meta("r").conditions),false);
});

test("L7d · lingue e gioco persistenti, due confronti senza dedurre parità da modificatori uguali",async()=>{
  const {sanitizeInitiativeCard}=await import("../src/initiativeCards.js");
  const {compareEnemy,mentalComparisons}=await import("../src/battleMaster.js");
  const intrigue={language1:"Elfico",language2:"Nanico",game:"Dadi"};
  const source={initiativeCard:sanitizeInitiativeCard({classExpertise:{intrigue},abilityModifiers:{int:2,wis:2,cha:2},
    characterBuild:[{classId:"ladro",level:9,subclassId:sub}]})};
  assert.deepEqual(source.initiativeCard.classExpertise.intrigue,intrigue);
  const target={initiativeCard:{abilityModifiers:{int:2,wis:1,cha:3},characterBuild:[{classId:"mago",level:9}]}};
  assert.deepEqual(compareEnemy(source,target,["int","wis"],mentalComparisons),["Int da verificare","Sag inferiore"]);
  assert.deepEqual(compareEnemy(source,target,["cha","level"],mentalComparisons),["Car superiore","Livelli di classe pari"]);
  assert.throws(()=>compareEnemy(source,target,["hp","ac"],mentalComparisons));
  assert.throws(()=>compareEnemy(source,target,["cha","level"]));
});
test("L7d · Aiuto in attacco misura 9 m anche come azione normale, senza toccare la prova",async()=>{
  const {executePcTurnAction}=await import("../src/pcAttackExecution.js");
  await scene(3);
  await sdk.scene.setMetadata({[ID+"/state"]:{...state,current:1}});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  const via=sub+"-maestro-di-tattiche";
  const help=(attackInstanceId,feature)=>executePcTurnAction({sourceId:"r",kind:"help",mode:"attack",targetId:"a",via:feature,attackInstanceId});
  items[1].position.x=1200;
  await assert.rejects(help("far",via),/9 m/);
  await assert.rejects(help("far2",""),/9 m/);
  items[1].position.x=900;
  await help("near",via);
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"tactics");
});
test("L7d · Anima Ingannevole richiede il privilegio e una magia pertinente",async()=>{
  const {deceitNote}=await import("../src/rogueOptions.js");
  assert.match(deceitNote("detect-thoughts"),/consenso/);
  assert.match(deceitNote("zone-of-truth"),/verità/i);
  assert.equal(deceitNote("hold-person"),"");
});
