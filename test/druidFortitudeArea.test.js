import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const id="druido-circolo-delle-spore-infestazione-fungina";

const dead={id:"dead",condition:"Morto",active:true,type:"manual"};
async function setup(data={}) {
  const characterBuild=[{classId:"druido",level:6,subclassId:"druido-circolo-delle-spore"}];
  const corpse={attitude:"enemy",inInitiative:true,hp:0,hpMax:18,creatureType:"beast",
    initiativeCard:{monster:{tokenSize:"small"}},conditions:{instances:[dead]},...data};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}},hp:17,hpMax:31}),
    token("a",structuredClone(corpse)),token("b",structuredClone(corpse))]);
  items[0].position={x:0,y:0};items[1].position={x:200,y:0};items[2].position={x:100,y:0};
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await turn(1,1);
}
const use=(targetId="a",params={})=>activateClassFeature({sourceId:"d",featureId:id,targetIds:[targetId],...params});

const pill=()=>meta("a").conditions?.instances?.find(i=>i.effectId===id && i.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

const isDead=()=>meta("a").conditions.instances.some(c=>c.condition==="Morto" && c.active!==false);

const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
const {executeSpellAreaResolution}=await import("../src/spellAreaResolutionExecutor.js");
const {transformationStashForMeta,transformationPreviewReturn}=await import("../src/transformationHpCore.js");

async function cast(askFortitude,targets=["a","b"],overrides={}) {
  const spellId="fireball",slotLevel=3;
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel}});
  const command=buildSpellAreaResolutionCommand({contract,spellId,phase:"cast",casterId:"d",slotLevel,
    placement:{status:"confirmed",spellId,ruleId:"fireball:cast",casterId:"d",
      preview:{start:{x:0,y:0},end:{x:3,y:0},gridOrigin:{x:0,y:0},targetIds:targets}},
    outcomes:Object.fromEntries(targets.map(id=>[id,"failed"])),hpAmount:7,validateSpatial:false});
  assert.equal(command.valid,true,JSON.stringify(command.errors));
  return executeSpellAreaResolution(command,{
    getItems:sdk.scene.items.getItems,updateItems:sdk.scene.items.updateItems,deleteItems:sdk.scene.items.deleteItems,
    getSceneMetadata:sdk.scene.getMetadata,setSceneMetadata:sdk.scene.setMetadata,currentSceneEpoch,
    isCurrent:()=>true,syncHPVisuals:async()=>{},emitFireballVisual:async()=>{},emitMatchedSpellVisual:async()=>{},
    withItemMetaHistory:history.withItemMetaHistory,askFortitude,...overrides,
  });
}
async function prepare() {
  await setup();
  Object.assign(meta("b"),{hp:12,conditions:{instances:[]}});
  await use();
}
test("Palla di Fuoco · nessun invio al rigetto, il raggio parte dopo l'esito reale e una sola volta",async()=>{
  await prepare();
  const shown=[];
  const emitFireballVisual=async event=>{shown.push([event.casterId,meta("a").hp,meta("b").hp,event.targetIds]);};
  const rejected=await cast(async()=>true,["a","b"],{emitFireballVisual,updateItems:async()=>{throw new Error("aggiornamento rifiutato");}});
  assert.equal(rejected.status,"failed",JSON.stringify(rejected));
  assert.deepEqual(shown,[]);
  const accepted=await cast(async()=>true,["a","b"],{emitFireballVisual});
  assert.equal(accepted.status,"applied",JSON.stringify(accepted.errors));
  assert.deepEqual(shown,[["d",1,5,[]]]);
  assert.ok(accepted.visualEvents.some(v=>v.type==="fireball"&&v.phase==="post-commit"));
  await undo();
  assert.equal(shown.length,1);
});

test("DR7i6 · il ritorno al cadavere è condizionato alla morte",async()=>{
  await prepare();
  const view=transformationPreviewReturn({stash:transformationStashForMeta(meta("a")),
    change:{mode:"damage",afterHP:0,hp:1,requested:7}});
  assert.doesNotMatch(view?.text || "",/torna alla sua forma/);
});
test("DR7i6 · Palla di Fuoco, solo lo zombi tira e resta a 1 PF, Annulla recupera il secondo bersaglio",async()=>{
  await prepare();
  const calls=[];
  const result=await cast(async(_,q)=>{calls.push(q);return true});
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.deepEqual(calls.map(c=>[c.actorId,c.subject]),[["a","TS Costituzione CD 12"]]);
  assert.deepEqual([meta("a").hp,!!pill(),isDead(),meta("b").hp],[1,true,false,5]);
  await undo();
  assert.deepEqual([meta("a").hp,!!pill(),meta("b").hp],[1,true,12]);
});
test("DR7i6 · tiro annullato senza danni al gruppo, fallimento e Annulla",async()=>{
  await prepare();
  const result=await cast(async()=>null);
  assert.equal(result.status,"rejected");
  assert.deepEqual([meta("a").hp,!!pill(),meta("b").hp],[1,true,12]);
  const failed=await cast(async()=>false);
  assert.equal(failed.status,"applied",JSON.stringify(failed.errors));
  assert.deepEqual([meta("a").hp,meta("a").hpMax,!!pill(),isDead(),meta("b").hp],[0,18,false,true,5]);
  await undo();
  assert.deepEqual([meta("a").hp,!!pill(),meta("b").hp],[1,true,12]);
});
test("DR7i6 · Interdizione alla Morte si consuma prima di Tempra anche nelle aree",async()=>{
  await prepare();
  meta("a").conditions.instances.push({id:"ward",condition:"Interdizione alla Morte",active:true,mechanics:{deathWard:true}});
  const result=await cast(async()=>assert.fail("nessuna domanda"));
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.deepEqual([meta("a").hp,!!pill(),meta("a").conditions.instances.some(i=>i.id==="ward")],[1,true,false]);
});
