import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sceneMetadata,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {pcAttackFeatureForm} from "../src/pcAttackFeatureFormCore.js";
import {monkBonusPlan} from "../src/monkTurn.js";
const {createClassFeatureSpellSlot:create,convertClassFeatureSpellSlot:convert}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="stregone-fonte-di-magia",points="stregone-punti-stregoneria",sourceId="s";
const turn=()=>sceneMetadata["com.thebigpicture.initiative/state"];
const setup=async(current=5)=>{
  await reset([token("s",{attitude:"pc",hp:8,hpMax:20,initiativeCard:{characterBuild:[{classId:"stregone",level:5}]},
    pcAttackState:{version:1,marker:"keep"},classFeatureState:{resources:{[points]:{current}}}}),token("other")]);
  turn().order=["s","other"];
};
const value=pool=>meta("s").classFeatureState.resources[pool]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const form=()=>pcAttackFeatureForm(getClassFeatureDefinition(id),{},{
  item:items.find(i=>i.id==="s"),turnState:turn(),characterBuild:meta("s").initiativeCard.characterBuild});
const args={sourceId,slotLevel:1};

test("ST2b · creazione, conversione e altre capacità condividono l’azione bonus, Annulla la restituisce",async()=>{
  await setup();
  await create(args);
  assert.equal(value(points),3);
  assert.equal(value("spell-slot-1"),5);
  assert.equal(meta("s").pcAttackState.marker,"keep");
  assert.equal(meta("s").pcAttackState.monkTurn?.bonus,"sorcery");
  assert.match(form().disabledReason,/bonus/);
  assert.match(monkBonusPlan(items[0],turn(),"druido-circolo-dei-sogni-balsamo-della-corte-dell-estate").reason,/bonus/);
  await assert.rejects(convert(args),/bonus/);
  await assert.rejects(create(args),/bonus/);
  assert.equal(value(points),3);
  await undo();
  assert.equal(value(points),5);
  assert.equal(meta("s").pcAttackState.monkTurn,undefined);
  assert.ok(!form().disabledReason);
  await create(args);
  turn().round=2;
  await convert(args);
  assert.equal(value(points),4);
  assert.equal(value("spell-slot-1"),4);
  assert.equal(meta("s").pcAttackState.monkTurn.bonus,"sorcery");
  await assert.rejects(create(args),/bonus/);
  await undo();
  assert.equal(value("spell-slot-1"),5);
  assert.equal(value(points),3);
  assert.ok(!form().disabledReason);
});

test("ST2b · solo nel proprio turno e con punti sufficienti, senza spese in caso di rifiuto",async()=>{
  await setup(2);
  turn().current=1;
  for(const action of [create,convert]) await assert.rejects(action(args),/turno/);
  assert.match(form().disabledReason,/turno/);
  turn().current=0;
  await assert.rejects(create({...args,slotLevel:3}));
  assert.equal(meta("s").pcAttackState.monkTurn,undefined);
  assert.equal(value(points),2);
  await convert(args);
  assert.equal(value(points),3);
  assert.equal(value("spell-slot-1"),3);
  assert.equal(meta("s").pcAttackState.monkTurn.bonus,"sorcery");
});

test("ST2b · fuori iniziativa restano possibili operazioni consecutive",async()=>{
  await setup();
  turn().order=[];
  await create(args);
  await convert(args);
  assert.equal(value(points),4);
  assert.equal(meta("s").pcAttackState.monkTurn,undefined);
});
