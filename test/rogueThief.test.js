import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {buildSpeedCheckSnapshot} from "../src/speedCheckCore.js";
import {linkCostMeters} from "../src/floorTransferCore.js";
const {executePcTurnAction}=await import("../src/pcAttackExecution.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {getEnabledClassFeatures,getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
test.after(cleanup);
const id="ladro-furfante-mani-veloci",turn={round:2,order:["r","t"],current:0};
const card=level=>({characterBuild:[{classId:"ladro",level,subclassId:"ladro-furfante"}],abilityModifiers:{dex:4},speed:9});
async function scene(level=9) {
  await reset([token("r",{hp:25,initiativeCard:card(level),inInitiative:true,attitude:"pc"}),
    token("t",{hp:0,hpMax:30,inInitiative:true,attitude:"pc",deathSaves:{successes:1,failures:2}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
}
function choice(action,targetIds=[]) {
  const f=getClassFeatureDefinition(id);
  return pcAttackFeatureRequest(f,pcAttackFeatureForm(f),{action},{sourceId:"r",targetIds});
}
const run=(action,n)=>executePcTurnAction({sourceId:"r",attackInstanceId:"thief"+n,...action});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("L4a · Mani Veloci condivide il limite con Azione Scaltra senza consumare un’azione ordinaria",async()=>{
  await scene();
  for (const kind of ["sleight","tools","object"]) {
    assert.deepEqual(choice(kind).turnAction,{kind,via:id});
    await run(choice(kind).turnAction,kind);
    assert.equal(meta("r").pcAttackState.monkTurn.bonus,"hands");
    await assert.rejects(run({kind:"dash",via:"ladro-azione-scaltra"},kind+"d"),/bonus/);
    await undo();
  }
  await assert.rejects(run({kind:"tools"},"tools0"),/Mani Veloci/);
  await scene(2);
  await assert.rejects(run(choice("object").turnAction,"low"),/scheda/);
});

test("L4a · col kit stabilizza, nessuna cura, Annulla ripristina tiri e azione bonus",async()=>{
  await scene();
  assert.ok(choice("stabilize").error);
  const kit=choice("stabilize",["t"]).turnAction;
  assert.deepEqual(kit,{kind:"stabilize",mode:"kit",via:id,targetId:"t"});
  await assert.rejects(run({...kit,mode:"success"},"check"),/kit/);
  await run(kit,"kit");
  assert.equal(meta("t").hp,0);
  assert.equal(meta("t").deathSaves,undefined);
  assert.ok(meta("t").conditions.instances.some(c=>c.condition==="Stabile"));
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"hands");
  await undo();
  assert.equal(meta("t").deathSaves.failures,2);
  assert.ok(!meta("r").pcAttackState?.monkTurn?.bonus);
});

test("L4a · scalare e cambiare piano non costano di più. Restano terreno, prono e il bonus di salto",async()=>{
  const {secondStory,thiefJump}=await import("../src/rogueThief.js");
  const enabled=n=>getEnabledClassFeatures(card(n));
  const snapshot=n=>buildSpeedCheckSnapshot({climbing:true,baseSpeedMeters:9,speedMeters:9,secondStory:secondStory(enabled(n))});
  assert.equal(snapshot(2).climbingCostMultiplier,2);
  assert.equal(snapshot(3).climbingCostMultiplier,1);
  assert.equal(snapshot(3).hasClimbingSpeed,false);
  assert.equal(linkCostMeters(3,"climb",snapshot(3)),3);
  assert.equal(linkCostMeters(3,"climb",{...snapshot(3),movementCostMultiplier:2}),6);
  assert.equal(linkCostMeters(3,"climb",{...snapshot(3),prone:true,movementCostMultiplier:2}),6);
  assert.equal(thiefJump(card(3),enabled(3)),1.2);
  assert.equal(thiefJump(card(3),[]),null);
});

test("L4a · Furtività Suprema confronta metà velocità senza aggiungere Scatto o leggere il turno scorso",async()=>{
  const {sneakNote}=await import("../src/rogueThief.js");
  await scene(8);
  const read=()=>sneakNote(items[0],"2:0:r");
  assert.equal(read(),"");
  await scene();
  meta("r").speedCheckMovement={turnKey:"2:0:r",totalMeters:4.5};
  assert.match(read(),/4,5.*vantaggio/);
  meta("r").speedCheckMovement.totalMeters=6;
  assert.match(read(),/superat/);
  meta("r").speedCheckMovement.turnKey="1:0:r";
  assert.doesNotMatch(read(),/superat/);
});
