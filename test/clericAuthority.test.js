import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history,effects} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {hasReactionUsed} from "../src/reactionTrackerCore.js";
const {authorityCast,voiceAllies,voiceReaction}=await import("../src/clericAuthority.js");
test.after(cleanup);
const card={characterBuild:[{classId:"chierico",level:1,subclassId:"chierico-dominio-dell-ordine"}]};
const state={order:["c","a","b","e"],round:1,current:0};
const spell={phase:"cast",targetIds:state.order};
const slot={slotLevel:1,operation:{type:"class-feature:adjust-resource"}};
async function setup(){
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a",{attitude:"ally",hp:8}),token("b",{attitude:"pc",hp:8}),token("e",{attitude:"enemy"})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  return authorityCast(items[0],state,spell,slot);
}
test("CH9c · solo alleati destinatari con reazione dopo un lancio con slot",async()=>{
  const cast=await setup();
  assert.deepEqual(voiceAllies(cast,items,state).map(i=>i.id),["a","b"]);
  assert.ok(!authorityCast(items[0],state,spell,{}));
  assert.ok(!authorityCast(items[0],state,{...spell,targetIds:["c"]},slot));
  assert.ok(!authorityCast(items[0],state,{...spell,phase:"prepare"},slot));
  meta("b").hp=0;
  assert.deepEqual(voiceAllies(cast,items,state).map(i=>i.id),["a"]);
  assert.throws(()=>voiceReaction(cast,items,state,"e"));
  assert.throws(()=>voiceReaction(cast,items,{...state,current:1},"a"));
  meta("c").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  assert.deepEqual(voiceAllies(cast,items,state),[]);
});
test("CH9c · la reazione scelta ha un proprio Annulla e ricontrolla la disponibilità",async()=>{
  const cast=await setup();
  const plan=voiceReaction(cast,items,state,"b");
  effects.requireAppliedEffectsMutation(await apply(plan.operations,plan.options));
  assert.ok(hasReactionUsed(meta("b").conditions));
  assert.ok(!hasReactionUsed(meta("a").conditions));
  assert.throws(()=>voiceReaction(cast,items,state,"b"));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(!hasReactionUsed(meta("b").conditions));
});
