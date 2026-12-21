import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { buildSpeedCheckSnapshot,limitedMovementRejection } from "../src/speedCheckCore.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {monkBonusPlan}=await import("../src/monkTurn.js");
const aim=await import("../src/rogueAim.js");
test.after(cleanup);
const id="ladro-steady-aim",turn={order:["r","t"],current:0,round:2},turnKey="2:0:r";
const use=()=>activateClassFeature({sourceId:"r",featureId:id});
const setTurn=s=>sdk.scene.setMetadata({[ID+"/state"]:s});
async function scene(level=3) {
  const initiativeCard={characterBuild:[{classId:"ladro",level},{classId:"mago",level:3}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[id]};
  await reset([token("r",{hp:25,initiativeCard,inInitiative:true,attitude:"pc"}),
    token("t",{hp:30,hpMax:30,inInitiative:true,attitude:"enemy"})]);
  await setTurn(turn);
}

test("L2b · Mira Stabile opzionale, dal 3°, nel proprio turno e prima di muoversi",async()=>{
  await scene(2);
  assert.ok(!getEnabledClassFeatures(meta("r").initiativeCard).some(f=>f.id===id));
  await scene();
  assert.ok(!getEnabledClassFeatures({...meta("r").initiativeCard,classFeaturesConfigured:false}).some(f=>f.id===id));
  await setTurn({...turn,current:1});
  await assert.rejects(use(),/turno/);
  await setTurn({...turn,order:[]});
  await assert.rejects(use(),/turno/);
  await setTurn(turn);
  const m=meta("r");
  m.speedCheckMovement={turnKey,totalMeters:1.5};
  await assert.rejects(use(),/movimento/);
  m.speedCheckMovement.turnKey="1:0:r";
  m.pcAttackState={turnActions:{turnKey,costMeters:1.5}};
  await assert.rejects(use(),/movimento/);
  m.pcAttackState={monkTurn:{turnKey,bonus:"hide"}};
  await assert.rejects(use(),/bonus/);
});

test("L2b · il primo attacco anche mancato esaurisce il vantaggio, la velocità resta zero. Annulla ripristina",async()=>{
  await scene();
  await use();
  assert.equal(aim.aimReady(items[0],turnKey),true);
  assert.match(monkBonusPlan(items[0],turn,"barbaro-ira").reason,/bonus/);
  const action={kind:"attack",id:"arma",label:"Arco",range:"ranged",components:[{id:"c1",type:"piercing",formula:"1d8"}]};
  const plan=buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],turnState:turn,action,outcome:"miss",
    componentAmounts:{},attackInstanceId:"miss"});
  const after=structuredClone(items[0]);
  after.metadata[ID+"/meta"].pcAttackState=plan.options.metadataPatches.find(p=>p.id==="r").fields.pcAttackState.value;
  assert.equal(aim.aimReady(after,turnKey),false);
  assert.equal(aim.aimLimitsMovement(after,turnKey),true);
  assert.equal(aim.aimLimitsMovement(after,"3:0:r"),false);
  const state={speedMeters:9,baseSpeedMeters:9,dashCount:2,bonusMeters:3,movementModes:[{id:"fly",speedMeters:12}]};
  const snapshot=buildSpeedCheckSnapshot({...state,steadyAim:true},true,true);
  assert.equal(snapshot.allowanceMeters,0);
  assert.equal(snapshot.speedMeters,0);
  assert.ok(limitedMovementRejection(snapshot,1)?.blocked);
  assert.match(snapshot.conditionSummary,/Mira Stabile/);
  assert.equal(buildSpeedCheckSnapshot(state,true,true).allowanceMeters,30);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(aim.aimLimitsMovement(items[0],turnKey),false);
});

test("L2b · Azione Scaltra e Maestro di Tattiche competono con Mira Stabile per la stessa azione bonus",async()=>{
  await scene();
  const {buildPcTurnActionMutation}=await import("../src/pcAttackTurnActionCore.js");
  const card=meta("r").initiativeCard;
  card.characterBuild[0].subclassId="ladro-pianificatore";
  card.enabledClassFeatureIds.push("ladro-azione-scaltra","ladro-pianificatore-maestro-di-tattiche");
  const run=()=>buildPcTurnActionMutation({sourceItem:items[0],turnState:turn,kind:"dash",via:"ladro-azione-scaltra",attackInstanceId:"dash"});
  const dash=run();
  const state=dash.options.metadataPatches[0].fields.pcAttackState.value;
  assert.equal(state.monkTurn?.bonus,"cunning");
  meta("r").pcAttackState=state;
  await assert.rejects(use(),/bonus/);
  assert.match(monkBonusPlan(items[0],turn,"ladro-pianificatore-maestro-di-tattiche").reason,/bonus/);
  delete meta("r").pcAttackState;
  await use();
  assert.throws(run,/bonus/);
});
