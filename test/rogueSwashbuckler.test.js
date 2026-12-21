import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {executePcManeuver}=await import("../src/pcAttackExecution.js");
const {buildPcGrappleEndMutation}=await import("../src/pcAttackManeuverCore.js");
test.after(cleanup);
const sub="ladro-spadaccino",elegant=sub+"-manovra-elegante";
const turn={round:1,current:0,order:["r","t","u"]};
const start=current=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,current}});
async function scene(level=17) {
  const initiativeCard={characterBuild:[{classId:"ladro",level,subclassId:sub}],abilityModifiers:{cha:3,str:2,dex:4}};
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard,attitude:"pc"}),
    token("t",{hp:35,inInitiative:true,attitude:"enemy"}),token("u",{hp:25,inInitiative:true,attitude:"ally"})]);
  await start(0);
}
const item=id=>items.find(actor=>actor.id===id);
const use=()=>activateClassFeature({sourceId:"r",featureId:elegant});
const pill=(id,feature)=>meta(id).conditions?.instances?.find(i=>i.effectId===feature && i.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("L8f · Manovra Elegante, soglia e bonus sul turno del Ladro",async()=>{
  await scene(12);
  await assert.rejects(use());
  await scene(13);
  await start(1);
  await assert.rejects(use(),/turno/);
  await start(0);
  await use();
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"elegant");
  assert.equal(pill("r",elegant).expiry.mode,"turn-end");
  await assert.rejects(use());
});
test("L8f · la prova di Lotta o Spinta, anche fallita, consuma il vantaggio una volta e si annulla",async()=>{
  for (const [kind,outcome] of [["grapple","failure"],["shove","success"]]) {
    await scene();
    await use();
    await executePcManeuver({sourceId:"r",targetId:"t",kind,outcome,effect:kind==="shove"?"prone":""});
    assert.equal(pill("r",elegant),undefined);
    assert.ok(!meta("r").classFeatureState.instances.some(i=>i.featureId===elegant));
    assert.equal(meta("r").pcAttackState.monkTurn.bonus,"elegant");
    await undo();
    assert.ok(pill("r",elegant));
    assert.ok(meta("r").classFeatureState.instances.some(i=>i.featureId===elegant));
  }
});
test("L8f · sfuggire alla presa consuma Manovra Elegante, il rilascio o un TS no",async()=>{
  await scene();
  await use();
  const hold={id:"presa",condition:"Afferrato",sourceId:"t",active:true};
  meta("r").conditions.instances.push(hold);
  const plan=(outcome,sourceId="r")=>buildPcGrappleEndMutation({sourceItem:item(sourceId),grappledItem:item("r"),
    items,outcome,instanceId:"presa",attackInstanceId:"escape",turnState:turn});
  assert.equal(plan("escape-failed").causality.maneuver.elegant,"r");
  assert.equal(plan("release","t").causality.maneuver.elegant,undefined);
  hold.escapeDC=14;
  assert.equal(plan("escaped").causality.maneuver.elegant,undefined);
});
