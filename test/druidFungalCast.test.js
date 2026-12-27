import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
test.after(cleanup);
const spores={classId:"druido",level:14,subclassId:"druido-circolo-delle-spore"};
async function setup() {
  await reset([token("a",{attitude:"pc",hp:30,hpMax:30,inInitiative:true}),
    token("b",{attitude:"enemy",hp:30,hpMax:30,inInitiative:true,initiativeCard:{characterBuild:[spores]}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["a","b"],round:1,current:0}});
  sdk.scene.items.getItemBounds=async()=>({min:{x:0,y:0},max:{x:150,y:150},center:{x:75,y:75},width:150,height:150});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
}
const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
const {executeSpellAreaResolution}=await import("../src/spellAreaResolutionExecutor.js");

async function cast(spellId,attackOutcome,extra={}) {
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast"});
  const command=buildSpellAreaResolutionCommand({contract,spellId,phase:"cast",casterId:"a",slotLevel:2,
    targetIds:["b"],attackOutcome,hpAmount:10,validateSpatial:false,...extra});
  assert.ok(command.valid,JSON.stringify(command.errors));
  const result=await executeSpellAreaResolution(command,{isCurrent:()=>true,syncHPVisuals:async()=>{},
    emitMatchedSpellVisual:async()=>{},getInitiativeActorId:async()=>"a"});
  return result;
}

test("DR7d · un critico non più valido non registra danni né effetti fino alla correzione",async()=>{
  await setup();
  const refused=await cast("guiding-bolt","critical");
  assert.match(JSON.stringify(refused.errors),/Corpo Fungino/);
  assert.equal(meta("b").hp,30);
  assert.equal((await cast("guiding-bolt","hit")).status,"applied");
  assert.equal(meta("b").hp,20);
});
test("DR7d · Coltello di Ghiaccio distingue il frammento dall’esplosione",async()=>{
  await setup();
  const spellId="xanathar-coltello-di-ghiaccio",targetIds=["b","a"];
  const placement={status:"confirmed",spellId,ruleId:spellId+":cast",casterId:"a",
    preview:{start:{x:0,y:0},end:{x:3,y:0},gridOrigin:{x:0,y:0},targetIds}};
  const args={targetIds,primaryTargetId:"b",primaryDamageAmount:7,placement,outcomes:{b:"failed",a:"failed"}};
  const refused=await cast(spellId,"critical",args);
  assert.match(JSON.stringify(refused.errors),/Corpo Fungino/);
  assert.equal(meta("a").hp,30);
  assert.equal(meta("b").hp,30);
  assert.equal((await cast(spellId,"hit",args)).status,"applied");
  assert.equal(meta("b").hp,13);
  assert.equal(meta("a").hp,20);
});
test("DR7d · un Druido incapacitato subisce anche i critici degli incantesimi",async()=>{
  await setup();
  meta("b").conditions={instances:[{id:"s",condition:"Stordito",active:true}]};
  assert.equal((await cast("guiding-bolt","critical")).status,"applied");
  assert.equal(meta("b").hp,20);
});

const {buildSpellActiveResolutionPayload}=await import("../src/spellActiveResolutionCore.js");
const {executeSpellActiveResolution}=await import("../src/spellApplicationExecutor.js");
const {getSpellDefinition}=await import("../src/spells-srd.js");

async function activeSpell(blade=false) {
  await setup();
  const spellId=blade?"tasha-lama-del-disastro":"spiritual-weapon";
  const spell=getSpellDefinition(spellId),instanceId="parent";
  const parent={spellId,instanceId,casterId:"a",name:spell.displayName,conc:blade,turns:10,
    castContext:{slotLevel:blade?9:2,boardToken:true}};
  meta("a")[ID+"/spells"]=[parent];
  if (blade) meta("a")[ID+"/concentration"]={blade:{...parent,targets:["a"]}};
  const root=token("weapon");
  root.layer="PROP";
  root.position={x:50,y:50};
  items[1].position={x:150,y:50};
  root.metadata[ID+"/spellBoardToken"]={kind:"spell-board-token",spellId,instanceId,casterId:"a"};
  items.push(root);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="weapon"?0:100;
    return {min:{x,y:0},max:{x:x+100,y:100},center:{x:x+50,y:50},width:100,height:100};
  };
  return {...buildSpellActiveResolutionPayload({spell,action:spell.activeActions.find(a=>a.resolutionKind==="single-attack"),
    group:{...parent,casterName:"Alleato"},sceneEpoch:currentSceneEpoch()}),zoneItemId:"weapon"};
}

test("DR7d2 · Arma Spirituale richiede dadi normali",async()=>{
  const payload=await activeSpell();
  await assert.rejects(executeSpellActiveResolution({payload,targetIds:["b"],attackOutcome:"critical",damageRoll:10}),/Corpo Fungino/);
  assert.equal(meta("b").hp,30);
  await executeSpellActiveResolution({payload,targetIds:["b"],attackOutcome:"hit",damageRoll:6});
  assert.equal(meta("b").hp,24);
});
test("DR7d2 · il critico del secondo attacco della Lama non lascia applicato il primo",async()=>{
  const payload=await activeSpell(true);
  const attacks=[{targetId:"b",attackOutcome:"hit",damageRoll:5},{targetId:"b",attackOutcome:"critical",damageRoll:10}];
  await assert.rejects(executeSpellActiveResolution({payload,targetIds:["b"],attacks}),/Corpo Fungino/);
  assert.equal(meta("b").hp,30);
  attacks[1].attackOutcome="hit";
  await executeSpellActiveResolution({payload,targetIds:["b"],attacks});
  assert.equal(meta("b").hp,15);
});
test("DR7d2 · un critico non valido non libera la Punizione Marchiante preparata",async()=>{
  await setup();
  const {executeSpellApplication}=await import("../src/spellApplicationExecutor.js");
  const {getSpellCastPhasePlan}=await import("../src/spellCastPhaseCore.js");
  const spell=getSpellDefinition("Punizione Marchiante"),castContext={slotLevel:2,phase:"resolve"};
  const parent={spellId:spell.id,instanceId:"brand",casterId:"a",targets:["a"],turns:9,conc:true,castContext:{slotLevel:2,phase:"prepare"}};
  meta("a")[ID+"/spells"]=[parent];
  meta("a")[ID+"/concentration"]={brand:parent};
  const resolve=attackOutcome=>executeSpellApplication({spell,casterId:"a",targetIds:["b"],castContext,turns:9,
    phasePlan:getSpellCastPhasePlan(spell,"resolve",castContext),activeConcentration:parent,
    attackOutcome,damageValue:8,manualAttackOutcomeRequired:true,requestedConcentration:true});
  await assert.rejects(resolve("critical"),/Corpo Fungino/);
  assert.equal(meta("b").hp,30);
  assert.equal(meta("a")[ID+"/spells"][0].instanceId,"brand");
  await resolve("hit");
  assert.equal(meta("b").hp,22);
});
