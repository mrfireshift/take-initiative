import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {TURN_UNDEAD,turningNote,turnedActionBlock} from "../src/paladinTurning.js";
import {CLERIC_CHANNEL} from "../src/clericOptions.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {creatureCanReact}=await import("../src/reactionCandidatesCore.js");
test.after(cleanup);
const turnState={order:["c","a","b"],current:0,round:1};
const setup=async(level=6)=>{
  const initiativeCard={characterBuild:[{classId:"chierico",level}],abilityModifiers:{wis:3,cha:0}};
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard}),
    token("a",{creatureType:"undead",inInitiative:true}),token("b",{creatureType:"non morto",inInitiative:true}),
    token("other",{creatureType:"humanoid"}),{...token("far"),position:{x:2000,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const use=(targetIds,mode="failed-targets")=>activateClassFeature({sourceId:"c",featureId:TURN_UNDEAD,targetIds,mode});
const turned=id=>meta(id).conditions?.instances?.find(c=>c.effectId===TURN_UNDEAD);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH3a · tipo, portata, percezione e CD di Saggezza. Basta vedere o sentire",async()=>{
  await setup();
  assert.match(turningNote(TURN_UNDEAD,meta("c").initiativeCard),/CD 14/);
  await assert.rejects(use(["a","other"]),/tipo/);
  await assert.rejects(use(["a","far"]),/portata/);
  await assert.rejects(use(["a","missing"]));
  await apply([{type:"condition:add",targetIds:["a","b"],conditionName:"Assordato"},
    {type:"condition:add",targetIds:["b"],conditionName:"Accecato"}]);
  await assert.rejects(use(["a","b"]),/percepire/);
  assert.ok(!meta("c").pcAttackState);
  await use(["a"]);
  assert.ok(turned("a"));
  assert.equal(turned("b"),undefined);
});

test("CH3a · azione e riserva una volta, niente reazioni, il danno libera il singolo. Annulla",async()=>{
  await setup();
  const {instance}=await use(["a","b"]);
  assert.equal(instance.expiresRound,10);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,TURN_UNDEAD);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.ok(turned("a") && turned("b") && !creatureCanReact(items[1]));
  const turn={...turnState,current:1};
  assert.match(turnedActionBlock(items[1],turn),/Scacciato/);
  for (const kind of ["dash","escape","dodge"]) assert.equal(turnedActionBlock(items[1],turn,kind),"");
  await assert.rejects(use([],"no-targets"),/Azione/);
  await apply([damage("a",1)],{operationId:"hit-a"});
  assert.ok(!turned("a") && turned("b") && creatureCanReact(items[1]));
  await undo();
  assert.ok(turned("a") && turned("b"));
  await undo();
  assert.ok(!turned("a") && !turned("b") && !meta("c").pcAttackState);
});

test("CH3a · nessun fallimento, nessuna condizione. Annulla anche il costo",async()=>{
  await setup(2);
  await use([],"no-targets");
  assert.ok(!turned("c") && !turned("a"));
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,0);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,TURN_UNDEAD);
  await undo();
  assert.ok(!meta("c").classFeatureState?.resources?.[CLERIC_CHANNEL]);
});
