import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {WILD_SHAPE,WILD_USES} from "../src/druidOptions.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const state=()=>meta("d").pcAttackState?.monkTurn;
const uses=()=>meta("d").classFeatureState?.resources?.[WILD_USES]?.current;
const form={name:"Wolf",ref:"Wolf|MM",source:"5etools",type:"beast",cr:"1/4",size:"medium",
  hitPoints:{average:11,formula:"2d8+2"},armorClass:13,speeds:{walk:12},actions:[]};
async function setup(tempHp=0){
  const characterBuild=[{classId:"druido",level:10,subclassId:"druido-circolo-delle-spore"}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},hp:17,hpMax:31,tempHp}),token("a")]);
  await turn();
}
const use=(params={})=>activateClassFeature({sourceId:"d",featureId:WILD_SHAPE,transformationForm:form,...params});
const revert=id=>deactivateClassFeature("d",id,{voluntary:true});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const entity="druido-circolo-delle-spore-entita-simbiotica";
const activate=()=>activateClassFeature({sourceId:"d",featureId:entity});
const active=()=>meta("d").classFeatureState?.instances?.some(i=>i.featureId===entity);
const pill=()=>meta("d").conditions?.instances?.find(i=>i.effectId===entity && i.active!==false);
const write=tempHp=>apply([{type:"hp:set",updates:[{itemId:"d",hp:17,hpMax:31,tempHp}]}]);
test("DR7e · un’azione e un uso di Forma, 40 PF temporanei con origine e Annulla",async()=>{
  await setup();
  await turn(1,1);
  await assert.rejects(activate(),/turno/);
  assert.equal(uses(),undefined);
  await turn();
  const result=await activate();
  assert.equal(uses(),1);
  assert.equal(state().actionFeature,entity);
  assert.equal(meta("d").hp,17);
  assert.equal(meta("d").tempHp,40);
  assert.ok(pill()?.id);
  assert.equal(meta("d").tempHpSource,pill().id);
  assert.equal(result.instance.expiresRound,100);
  await assert.rejects(use(),/azione/i);
  await undo();
  assert.equal(uses(),undefined);
  assert.ok(!active() && !pill() && !meta("d").tempHp && !meta("d").tempHpSource);
});
test("DR7e · resta con un PF temporaneo, termina a zero, Annulla ripristina anche la fonte",async()=>{
  await setup();await activate();await write(1);
  assert.ok(active() && pill());
  await write(0);
  assert.ok(!active() && !pill());
  await undo();
  assert.ok(active() && pill());
  assert.equal(meta("d").tempHp,1);
  assert.equal(meta("d").tempHpSource,pill().id);
});
test("DR7e · una nuova fonte di PF temporanei conserva i propri punti",async()=>{
  await setup();await activate();await write(45);
  assert.ok(!active() && !pill());
  assert.equal(meta("d").tempHp,45);
  assert.ok(!meta("d").tempHpSource);
});
test("DR7e · termine del beneficio e nuovo uso di Forma Selvatica",async()=>{
  await setup();
  const {instance}=await activate();
  await deactivateClassFeature("d",instance.instanceId);
  assert.ok(!active() && !pill() && !meta("d").tempHp);
  await undo();
  await turn(2);
  await use();
  assert.ok(!active() && !pill() && !meta("d").tempHp);
  assert.equal(meta("d").hp,11);
  assert.equal(uses(),0);
  await undo();
  assert.ok(active() && pill());
  assert.equal(meta("d").tempHp,40);
  assert.equal(uses(),1);
});

const replace=ask=>activateClassFeature({sourceId:"d",featureId:entity,askReplacement:ask});
test("DR7e2 · scelta di sostituire i PF esistenti, anche se pari o superiori, con Annulla",async()=>{
  sdk.player.getId=async()=>"gm";
  for (const prior of [12,40,52]) {
    await setup(prior);
    let count=0;
    await replace(q=>{count++;assert.match(q.subject,new RegExp(prior+".*40"));return true});
    assert.equal(count,1);
    assert.equal(meta("d").tempHp,40);
    assert.equal(meta("d").tempHpSource,pill().id);
    assert.equal(uses(),1);
    await undo();
    assert.equal(meta("d").tempHp,prior);
    assert.ok(!meta("d").tempHpSource && !active());
  }
});
test("DR7e2 · annullamento e cambio di turno durante la domanda non consumano nulla",async()=>{
  sdk.player.getId=async()=>"gm";
  await setup(46);
  await assert.rejects(replace(()=>null),/annullata/);
  await assert.rejects(replace(async()=>{await turn(2);return true}),/annullata/);
  assert.equal(uses(),undefined);
  assert.ok(!state() && !active());
  assert.equal(meta("d").tempHp,46);
});
test("DR7e2 · i PF vincolati a una trasformazione non si possono cedere",async()=>{
  await setup(15);
  meta("d").tempHpSource="locked";
  meta("d").conditions={instances:[{id:"locked",condition:"Forma",active:true,mechanics:{tempHpLocked:true}}]};
  await assert.rejects(replace(()=>assert.fail("nessuna offerta")),/trasformazione/);
  assert.equal(uses(),undefined);
  assert.equal(meta("d").tempHp,15);
});
