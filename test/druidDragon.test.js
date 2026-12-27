import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="druido-circolo-delle-stelle-forma-siderale";
const active=()=>meta("d").classFeatureState?.instances?.filter(i=>i.featureId===id)||[];
const cast=choiceId=>activateClassFeature({sourceId:"d",featureId:id,choiceId});
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current}});
const undoForm=async()=>{
  const entry=(await history.getHistoryEntries()).at(-1);
  assert.match(entry.label,/Forma Siderale/);
  assert.ok(entry);
  await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
};
async function setup(level=5) {
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-delle-stelle"},...(level<20?[{classId:"mago",level:20-level}]:[])];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,speed:9,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"ally",hp:10,hpMax:14})]);
  await turn();
  items[0].position={x:0,y:0};items[1].position={x:100,y:0};
}

const {concentrationSaveWarningsForItems,CONCENTRATION_KEY}=await import("../src/concentrationSaveReminderCore.js");
const {tokenHasFlyingSpeed}=await import("../src/speedCheck.js");
const {resolveConditionSpeed}=await import("../src/conditionSpeedCore.js");
const hint=()=>concentrationSaveWarningsForItems({items,changes:[{itemId:"d",damage:28}],eventId:"hit"})[0];

test("DR8f · Drago al 2° e 9° da druido, minimo sul d20 senza alterare CD e bonus, niente volo",async()=>{
  for (const level of [2,9]) {
    await setup(level);
    await cast("drago");
    assert.equal(hint(),undefined);
    meta("d")[CONCENTRATION_KEY]={spell:{instanceId:"spell",name:"Ragnatela"}};
    meta("d").initiativeCard.savingThrows={con:4};
    assert.equal(hint().dc,14);
    assert.equal(hint().notice.saveHint.bonus,4);
    assert.match(hint().notice.saveHint.roll,/d20.*10/);
    assert.equal(await tokenHasFlyingSpeed(items[0]),false);
  }
});
test("DR8f · Drago al 10° e al 20° da druido. Volo 6 m, fine del volo con Annulla",async()=>{
  const {dragonFlight}=await import("../src/druidStars.js");
  for (const level of [10,20]) {
    await setup(level);
    await cast("drago");
    assert.equal(await tokenHasFlyingSpeed(items[0]),true);
    const movement=dragonFlight(items[0]);
    const profile=resolveConditionSpeed(9,[{id:"flight",effectId:id,active:true,mechanics:{movement}}],[],"fly");
    assert.equal(profile.movementModes.find(m=>m.id==="fly")?.baseSpeedMeters,6);
    await undoForm();
    assert.equal(active().length,0);
    assert.equal(await tokenHasFlyingSpeed(items[0]),false);
    assert.equal(dragonFlight(items[0]),null);
  }
});
test("DR8f · le altre costellazioni non suggeriscono il minimo e non conferiscono volo",async()=>{
  for(const choice of ["calice","arciere"]) {
    await setup(10);
    await cast(choice);
    meta("d")[CONCENTRATION_KEY]={spell:{instanceId:"spell",name:"Ragnatela"}};
    assert.ok(!hint().notice.saveHint?.roll);
    assert.equal(await tokenHasFlyingSpeed(items[0]),false);
  }
});
