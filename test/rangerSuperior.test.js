import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,sdk,history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { reactionPromptCandidates } from "../src/reactionPromptView.js";
import { hasReactionUsed } from "../src/reactionTrackerCore.js";
import { evasionForItem } from "../src/damageDefensesCore.js";
const {useRedirect}=await import("../src/reactionFeatureRuntime.js");
test.after(cleanup);
const parent="ranger-cacciatore-difesa-del-cacciatore-superiore";
const state={order:["a","r","v"],current:0,round:2};
const event={trigger:"miss",attackerId:"a",targetIds:["r"],range:"melee",attackRoll:true,reachFeet:10};
function offer(change={}) {
  const distance=(from,to)=>from.id==="a" && to.id==="v"?3:6;
  return reactionPromptCandidates({event:{...event,...change},items,state,distance},"before").find(c=>c.reactionId==="stand-against-the-tide");
}
async function scene(level=15,choices=["opporsi-alla-marea"]){
  const card={characterBuild:[{classId:"ranger",level,subclassId:"ranger-cacciatore"}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[parent,...choices.map(c=>parent+"-"+c)]};
  await reset([token("r",{hp:22,inInitiative:true,attitude:"pc",initiativeCard:card}),
    token("a",{hp:20,inInitiative:true,attitude:"enemy"}),token("v",{hp:31,inInitiative:true,attitude:"ally"})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
}
test("R5f · Opporsi alla Marea dopo un mancato ostile in mischia, portata misurata dall’attaccante",async()=>{
  await scene(14);
  assert.ok(!offer());
  await scene();
  assert.ok(!offer({trigger:"hit"}));
  assert.ok(!offer({range:"ranged"}));
  assert.ok(!offer({reachFeet:5}));
  assert.deepEqual(offer().redirectTargets.map(t=>t.id),["v"]);
  meta("a").attitude="ally";
  assert.ok(!offer());
});
test("R5f · nuova lettura, nessun colpo automatico, una reazione annullabile",async()=>{
  await scene();
  const api={...sdk,scene:{...sdk.scene,grid:{getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})}}};
  const candidate={...offer(),redirectId:"v"};
  items[2].position.x=900;
  assert.equal((await useRedirect(candidate,api)).ok,false);
  items[2].position.x=150;
  assert.equal((await useRedirect({...candidate,redirectId:"a"},api)).ok,false);
  assert.equal((await useRedirect(candidate,api)).ok,true);
  assert.equal(hasReactionUsed(meta("r").conditions),true);
  assert.deepEqual([meta("r").hp,meta("v").hp],[22,31]);
  assert.equal((await useRedirect(candidate,api)).ok,false);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(hasReactionUsed(meta("r").conditions),false);
});
test("R5f · Elusione e Schivata Prodigiosa sono alternative",async()=>{
  const dodge=()=>reactionPromptCandidates({event:{...event,trigger:"hit",damageTypes:["slashing"]},
    items,state,distance:()=>1.5},"before").some(c=>c.featureId===parent+"-schivata-prodigiosa");
  await scene(15,["elusione"]);
  assert.ok(evasionForItem(items[0],ID+"/meta"));
  assert.ok(!dodge());
  await scene(15,["schivata-prodigiosa"]);
  assert.ok(!evasionForItem(items[0],ID+"/meta"));
  assert.ok(dodge());
});
