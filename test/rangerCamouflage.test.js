import test from "node:test";
import assert from "node:assert/strict";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {cleanup,token,reset,meta,history,sdk,effects} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
const {buildPcTurnActionMutation}=await import("../src/pcAttackTurnActionCore.js");
const {camouflageChanges,camouflagedIds}=await import("../src/rangerCamouflage.js");
test.after(cleanup);
const key=ID+"/meta";
const ranger=(level,extra={})=>token("r",{attitude:"pc",inInitiative:true,
  initiativeCard:{characterBuild:[{classId:"ranger",level}],...extra}});
function hide(sourceItem,stealth=13,via="") {
  return buildPcTurnActionMutation({sourceItem,turnState:{round:1,current:0,order:["r","u"]},
    kind:"hide",attackInstanceId:"hide",via,camouflage:true,stealth});
}
test("R3c · solo Ranger PHB abilitato dal 10°, totale obbligatorio, anche con Svanire",()=>{
  assert.throws(()=>hide(ranger(9)),/Vista/);
  assert.throws(()=>hide(ranger(10,{classFeaturesConfigured:true,enabledClassFeatureIds:[]})),/Vista/);
  assert.equal(hide(ranger(10,{characterBuild:[{classId:"ranger-revised",level:15}]})).options.history.payload.causality.turnAction.stealth,13);
  assert.throws(()=>hide(ranger(10),null),/Furtività/);
  for (const plan of [hide(ranger(10)),hide(ranger(14),13,"ranger-svanire")]) {
    const pill=plan.operations.find(op=>op.conditionName==="Nascosto");
    assert.equal(pill.options.displayLabel,"Nascosto · Furtività 23");
    assert.equal(pill.options.mechanics.camouflage.base,13);
    assert.equal(plan.options.history.payload.causality.turnAction.stealth,23);
  }
});
test("R3c · movimento, azione o reazione tolgono solo il +10 e preservano le altre condizioni",()=>{
  const actor=ranger(10),other=ranger(12);other.id="u";
  const pill=hide(actor,0).operations.find(op=>op.conditionName==="Nascosto");
  const hidden={id:"hide",condition:"Nascosto",...pill.options};
  const extra={id:"one",condition:"Benedetto"};
  actor.metadata[key].conditions={instances:[hidden,extra]};
  const items=[actor,other];
  assert.deepEqual(camouflagedIds(items,["r","u"]),["r"]);
  const action=id=>({history:{payload:{causality:{turnAction:{kind:"dash"},actor:{tokenId:id}}}}});
  assert.equal(camouflageChanges(items,action("u"),[]),null);
  assert.equal(camouflageChanges(items,{sourceId:"r"},[]),null);
  const reaction=[{type:"condition:add",targetIds:["r"],conditionName:"Reazione usata"}];
  for (const [command,ops] of [[action("r"),[]],[{},reaction],[{kind:"camouflage-move",targetIds:["r"]},[]]]) {
    const [updated,retained]=camouflageChanges(items,command,ops).instancesByTarget.r;
    assert.equal(updated.displayLabel,"Nascosto · Furtività 0");
    assert.equal(updated.id,"hide");
    assert.equal(updated.mechanics.camouflage,undefined);
    assert.equal(retained,extra);
  }
  assert.equal(hidden.mechanics.camouflage.base,0);
});

test("R3c · la cronologia ripristina il bonus, gli eventi vecchi non modificano un altro tentativo",async()=>{
  const actor=ranger(14);
  await reset([actor,token("t")]);
  await sdk.scene.setMetadata({[ID+"/state"]:{round:3,current:0,order:["r","t"]}});
  const plan=hide(actor);
  await effects.runEffectsMutation(plan.operations,plan.options);
  const hidden=()=>meta("r").conditions.instances.find(p=>p.condition==="Nascosto");
  assert.equal(hidden().displayLabel,"Nascosto · Furtività 23");
  const move=id=>effects.runEffectsMutation([],{kind:"camouflage-move",targetIds:["r"],label:"Movimento",
    history:{kind:"camouflage-move",label:"Movimento",payload:{camouflageIds:{r:id}}}});
  await move("precedente");
  assert.equal(hidden().displayLabel,"Nascosto · Furtività 23");
  await move(hidden().id);
  assert.equal(hidden().displayLabel,"Nascosto · Furtività 13");
  const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  await undo();
  assert.equal(hidden().displayLabel,"Nascosto · Furtività 23");
  const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
  await activateClassFeature({sourceId:"r",featureId:"ranger-consapevolezza-primordiale",slotLevel:1});
  assert.equal(hidden().displayLabel,"Nascosto · Furtività 13");
  await undo();
  assert.equal(hidden().displayLabel,"Nascosto · Furtività 23");
});

test("R3c · il modulo di Svanire conserva il totale prima del bonus",async()=>{
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const feature=getClassFeatureDefinition("ranger-svanire");
  const form=pcAttackFeatureForm(feature,{},{canCamouflage:true});
  assert.ok(form.fields.find(f=>f.id==="camouflage"));
  assert.ok(!pcAttackFeatureForm(feature).fields.find(f=>f.id==="camouflage"));
  assert.match(pcAttackFeatureRequest(feature,form,{camouflage:true}).error,/Furtività/);
  const request=pcAttackFeatureRequest(feature,form,{camouflage:true,stealth:"14"});
  assert.deepEqual(request.turnAction,{kind:"hide",via:feature.id,camouflage:true,stealth:14});
});
