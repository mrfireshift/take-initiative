import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sceneMetadata} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {pcAttackFeatureForm,pcAttackFeatureRequest} from "../src/pcAttackFeatureFormCore.js";
const {convertClassFeatureSpellSlot:convert}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="stregone-fonte-di-magia",points="stregone-punti-stregoneria",sourceId="s";
const feature=getClassFeatureDefinition(id);
const characterBuild=[{classId:"stregone",level:5},{classId:"warlock",level:5}];
const setup=async(current=4,pact=2)=>{
  await reset([token(sourceId,{attitude:"pc",hp:8,hpMax:20,initiativeCard:{characterBuild},
    classFeatureState:{resources:{[points]:{current},"spell-slot-pact":{current:pact},"spell-slot-3":{current:2}}}})]);
  sceneMetadata["com.thebigpicture.initiative/state"].order=[sourceId];
};
const amounts=()=>[points,"spell-slot-3","spell-slot-pact"].map(key=>meta("s").classFeatureState.resources[key].current);
const request={sourceId,slotLevel:3};
const form=current=>pcAttackFeatureForm(feature,{resources:{[id]:[{current,maximum:5}]}},
  {characterBuild,spellSlots:[{level:3,current:2},{level:3,current:2,pact:true}]});

test("ST2c2 · conversione di uno slot del Patto a parità di livello, limite e Annulla",async()=>{
  await setup();
  const result=await convert({...request,slotPact:true});
  assert.deepEqual(amounts(),[5,2,1]);
  assert.equal(result.pointsRecovered,1);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(amounts(),[4,2,2]);
  assert.equal(meta("s").pcAttackState?.monkTurn,undefined);
  await convert({...request,slotPact:false});
  assert.deepEqual(amounts(),[5,1,2]);
});

test("ST2c2 · niente spesa a riserva piena o con una scelta del Patto scaduta",async()=>{
  await setup(5);
  await assert.rejects(convert(request),/massimo/);
  assert.deepEqual(amounts(),[5,2,2]);
  assert.equal(meta("s").pcAttackState?.monkTurn,undefined);
  await setup(1,0);
  await assert.rejects(convert({...request,slotPact:true}),/Nessuno slot/);
  assert.deepEqual(amounts(),[1,2,0]);
  assert.equal(meta("s").pcAttackState?.monkTurn,undefined);
});

test("ST2c2 · due slot distinti in console, solo punti recuperabili e controllo della scelta",()=>{
  const ready=form(4);
  const rows=ready.fields[0].options.filter(o=>o.value.startsWith("convert"));
  assert.deepEqual(rows.map(o=>o.value),["convert:3","convert-pact:3"]);
  assert.ok(rows.every(o=>o.label.includes("+1")));
  assert.match(rows[1].label,/Patto/);
  const params=operation=>pcAttackFeatureRequest(feature,ready,{operation},{sourceId}).params;
  assert.equal(params("convert:3").slotPact,false);
  assert.equal(params("convert-pact:3").slotPact,true);
  assert.ok(form(5).fields[0].options.every(o=>o.value.startsWith("create:")));
  assert.ok(pcAttackFeatureRequest(feature,ready,{operation:"convert:9"},{sourceId}).error);
});
