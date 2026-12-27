import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,items,meta,token,sdk,history} from "../test-support/sharedHpHarness.js";
const {currentSceneEpoch}=await import("../src/sceneEpoch.js");
import {ID} from "../src/constants.js";
import {getSpellDefinition} from "../src/spells-srd.js";
import {buildSpellActiveResolutionPayload} from "../src/spellActiveResolutionCore.js";
const {executeSpellActiveResolution}=await import("../src/spellApplicationExecutor.js");

test.after(cleanup);
const pool="mago-interdizione-arcana-pf";
const mage=(id,current)=>token(id,{hp:18,hpMax:20,inInitiative:true,
  initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],
    abilityModifiers:{int:4},damageDefenses:{resistances:["force"]}},
  classFeatureState:{resources:{[pool]:{current,maximum:22}}}});
const state=id=>[meta(id).hp,meta(id).classFeatureState.resources[pool].current];
const hit=(targetId,damageRoll,attackOutcome="hit")=>({targetId,damageRoll,attackOutcome});

for (const [label,attacks,first,second] of [
  ["due colpi sullo stesso Mago",[hit("b",5),hit("b",13)],[13,0],[18,6]],
  ["due Maghi",[hit("b",5),hit("c",13)],[18,3],[15,0]],
  ["mancato e critico",[hit("b",0,"miss"),hit("b",13,"critical")],[16,0],[18,6]],
  ["interamente assorbiti",[hit("b",4),hit("b",4)],[18,0],[18,6]],
]) test("MG4b10 · Lama del Disastro, "+label,async()=>{
  await reset([token("a",{attitude:"pc",inInitiative:true}),mage("b",8),mage("c",6)]);
  const spellId="tasha-lama-del-disastro",spell=getSpellDefinition(spellId),instanceId="parent";
  const parent={spellId,instanceId,casterId:"a",name:spell.displayName,conc:true,turns:10,castContext:{slotLevel:9,boardToken:true}};
  meta("a")[ID+"/spells"]=[parent];
  meta("a")[ID+"/concentration"]={blade:{...parent,targets:["a"]}};
  const root=token("weapon");
  root.layer="PROP";
  root.position={x:50,y:50};
  items[1].position={x:150,y:50};
  items[2].position={x:50,y:150};
  root.metadata[ID+"/spellBoardToken"]={kind:"spell-board-token",spellId,instanceId,casterId:"a"};
  items.push(root);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="weapon"?0:100;
    return {min:{x,y:0},max:{x:x+100,y:100},center:{x:x+50,y:50},width:100,height:100};
  };
  const payload=buildSpellActiveResolutionPayload({spell,action:spell.activeActions.find(a=>a.resolutionKind==="single-attack"),
    group:{...parent,casterName:"Mago"},sceneEpoch:currentSceneEpoch(),zoneItemId:"weapon"});
  await executeSpellActiveResolution({payload,targetIds:[...new Set(attacks.map(a=>a.targetId))],attacks});
  assert.deepEqual(state("b"),first);
  assert.deepEqual(state("c"),second);
  const entry=(await history.getHistoryEntries()).at(-1);
  assert.ok(entry);
  await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(state("b"),[18,8]);
  assert.deepEqual(state("c"),[18,6]);
});
