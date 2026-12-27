import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,items,effects,history} from "../test-support/sharedHpHarness.js";
import {GRAVE_PATH,CLERIC_CHANNEL} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {graveAttack,graveHit,attackDefensesFor}=await import("../src/damageDefensesCore.js");
test.after(cleanup);
const key=ID+"/meta";
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",attackBonus:6,
  components:[{id:"c1",formula:"1d8+3",type:"slashing"}]};
const setup=async(damageDefenses={},attitude="ally")=>{
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild:[
      {classId:"chierico",level:2,subclassId:"chierico-dominio-della-tomba"}]}}),
    token("a",{attitude,hp:30,hpMax:30,inInitiative:true,initiativeCard:{quickActions:[sword]}}),
    token("b",{attitude:"enemy",hp:30,hpMax:30,inInitiative:true,initiativeCard:{damageDefenses}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round:1,current:0}});
  sdk.scene.items.getItemBounds=async()=>({min:{x:0,y:0},max:{x:150,y:150},center:{x:75,y:75},width:150,height:150});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const use=()=>activateClassFeature({sourceId:"c",featureId:GRAVE_PATH,targetIds:["b"]});
const options=(outcome="hit")=>({action:sword,sourceItem:items[1],targetItem:items[2],outcome,amounts:{c1:5}});
const apply=async(outcome="hit")=>{
  const plan=buildPcAttackMutation({...options(outcome),componentAmounts:{c1:5},attackInstanceId:"grave-"+outcome});
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(plan.operations,plan.options));
};
const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
const {executeSpellAreaResolution}=await import("../src/spellAreaResolutionExecutor.js");

async function cast(spellId,attackOutcome,extra={},askOrderWrath) {
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast"});
  const command=buildSpellAreaResolutionCommand({contract,spellId,phase:"cast",casterId:"a",slotLevel:2,
    targetIds:["b"],attackOutcome,hpAmount:10,validateSpatial:false,...extra});
  assert.ok(command.valid,JSON.stringify(command.errors));
  const result=await executeSpellAreaResolution(command,{isCurrent:()=>true,askOrderWrath,syncHPVisuals:async()=>{},
    emitMatchedSpellVisual:async()=>{},getInitiativeActorId:async()=>"a"});
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
}
const order=()=>({id:"order",sourceId:"c",targetId:"b",active:true,mechanics:{orderSide:"party"},
  effectId:"chierico-dominio-dell-ordine-ira-dell-ordine",condition:"Ira dell’Ordine"});
const cursed=()=>meta("b").conditions?.instances?.some(c=>c.id==="order" && c.active!==false);
test("CH9i2 · colpo diretto, resistenza psichica, tiro assente sul mancato, Annulla",async()=>{
  await setup({resistances:["psychic"]});
  meta("b").conditions={instances:[order()]};
  await cast("acid-arrow","miss",{},()=>assert.fail("nessun colpo"));
  assert.equal(meta("b").hp,25);
  assert.ok(cursed());
  await cast("guiding-bolt","hit",{},q=>{
    assert.equal(q.field.max,16);
    return "7";
  });
  assert.equal(meta("b").hp,12);
  assert.ok(!cursed());
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("b").hp,25);
  assert.ok(cursed());
  await assert.rejects(cast("guiding-bolt","hit",{},()=>null),/annullata/);
  assert.ok(cursed());
  assert.equal(meta("b").hp,25);
});
test("CH9i2 · l’Ira segue solo il frammento di Coltello di Ghiaccio",async()=>{
  await setup();
  meta("b").conditions={instances:[order()]};
  const spellId="xanathar-coltello-di-ghiaccio",targetIds=["b","a"];
  const placement={status:"confirmed",spellId,ruleId:spellId+":cast",casterId:"a",
    preview:{start:{x:0,y:0},end:{x:3,y:0},gridOrigin:{x:0,y:0},targetIds}};
  await cast(spellId,"hit",{targetIds,primaryTargetId:"b",primaryDamageAmount:7,
    placement,outcomes:{b:"failed",a:"failed"}},()=>"6");
  assert.equal(meta("b").hp,7);
  assert.equal(meta("a").hp,20);
  assert.ok(!cursed());
});

test("CH8g · Freccia Acida mancata conserva la maledizione, Dardo Tracciante la consuma",async()=>{
  await setup();
  await use();
  await cast("acid-arrow","miss");
  assert.equal(meta("b").hp,25);
  assert.ok(marked());
  await cast("guiding-bolt","hit");
  assert.equal(meta("b").hp,5);
  assert.ok(!marked() && !active());
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(marked() && active());
  assert.equal(meta("b").hp,25);
});
test("CH8g · Coltello di Ghiaccio, solo il colpo diretto porta la vulnerabilità",async()=>{
  await setup();
  await use();
  const spellId="xanathar-coltello-di-ghiaccio",targetIds=["b","a"];
  const placement={status:"confirmed",spellId,ruleId:spellId+":cast",casterId:"a",
    preview:{start:{x:0,y:0},end:{x:3,y:0},gridOrigin:{x:0,y:0},targetIds}};
  await cast(spellId,"hit",{targetIds,primaryTargetId:"b",primaryDamageAmount:7,
    placement,outcomes:{b:"failed",a:"failed"}});
  assert.equal(meta("b").hp,6);
  assert.equal(meta("a").hp,20);
  assert.ok(!marked());
});
const {buildSpellActiveResolutionPayload}=await import("../src/spellActiveResolutionCore.js");
const {executeSpellActiveResolution}=await import("../src/spellApplicationExecutor.js");
const {getSpellDefinition}=await import("../src/spells-srd.js");

async function activeSpell(blade=false) {
  await setup();
  await use();
  const spellId=blade?"tasha-lama-del-disastro":"spiritual-weapon";
  const spell=getSpellDefinition(spellId),instanceId="parent";
  const parent={spellId,instanceId,casterId:"a",name:spell.displayName,conc:blade,turns:10,
    castContext:{slotLevel:blade?9:2,boardToken:true}};
  meta("a")[ID+"/spells"]=[parent];
  if (blade) meta("a")[ID+"/concentration"]={blade:{...parent,targets:["a"]}};
  const root=token("weapon");
  root.layer="PROP";
  root.position={x:50,y:50};
  items[2].position={x:150,y:50};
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
test("CH9i3 · Arma Spirituale, critico, annullamento e ripristino del vantaggio di squadra",async()=>{
  const payload=await activeSpell();
  meta("b").conditions.instances.push(order());
  const resolve=askOrderWrath=>executeSpellActiveResolution({payload,targetIds:["b"],attackOutcome:"critical",damageRoll:5,askOrderWrath});
  await assert.rejects(resolve(()=>null),/annullata/);
  assert.ok(cursed() && marked());
  await resolve(q=>{assert.equal(q.field.max,32);return "6";});
  assert.equal(meta("b").hp,8);
  assert.ok(!cursed() && !marked());
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(cursed() && marked());
  assert.equal(meta("b").hp,30);
});
test("CH9i3 · Lama del Disastro, un solo tiro di Ira per il primo colpo a segno",async()=>{
  for (const [first,left] of [["hit",9],["miss",10]]) {
    const payload=await activeSpell(true);
    meta("b").conditions.instances.push(order());
    const attacks=[{targetId:"b",attackOutcome:first,damageRoll:first==="hit"?4:0},{targetId:"b",attackOutcome:"hit",damageRoll:7}];
    let count=0;
    await executeSpellActiveResolution({payload,targetIds:["b"],attacks,askOrderWrath:()=>{count++;return "3";}});
    assert.equal(count,1);
    assert.equal(meta("b").hp,left);
    assert.ok(!cursed());
  }
});
test("CH9i3 · Punizione Marchiante preparata e danni psichici sullo stesso bersaglio",async()=>{
  await setup({resistances:["psychic"]});
  meta("b").conditions={instances:[order()]};
  const {executeSpellApplication}=await import("../src/spellApplicationExecutor.js");
  const {getSpellCastPhasePlan}=await import("../src/spellCastPhaseCore.js");
  const spell=getSpellDefinition("Punizione Marchiante"),castContext={slotLevel:2,phase:"resolve"};
  const parent={spellId:spell.id,instanceId:"brand",casterId:"a",targets:["a"],turns:9,conc:true,castContext:{...castContext,phase:"prepare"}};
  meta("a")[ID+"/spells"]=[parent];
  meta("a")[ID+"/concentration"]={brand:parent};
  await executeSpellApplication({spell,casterId:"a",targetIds:["b"],castContext,turns:9,
    phasePlan:getSpellCastPhasePlan(spell,"resolve",castContext),activeConcentration:parent,
    attackOutcome:"hit",damageValue:8,manualAttackOutcomeRequired:true,requestedConcentration:true,askOrderWrath:()=>"5"});
  assert.equal(meta("b").hp,20);
  assert.ok(!cursed());
});

test("CH8g2 · critico dell’Arma Spirituale, Annulla restituisce la maledizione",async()=>{
  const payload=await activeSpell();
  await executeSpellActiveResolution({payload,targetIds:["b"],attackOutcome:"critical",damageRoll:10});
  assert.equal(meta("b").hp,10);
  assert.ok(!marked() && !active());
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(marked() && active());
  assert.equal(meta("b").hp,30);
});
test("CH8g2 · Lama del Disastro, solo il primo attacco a segno sullo stesso bersaglio",async()=>{
  for (const [first,left] of [["hit",15],["miss",16]]) {
    const payload=await activeSpell(true);
    const attacks=[{targetId:"b",attackOutcome:first,damageRoll:first==="hit"?4:0},{targetId:"b",attackOutcome:"hit",damageRoll:7}];
    await executeSpellActiveResolution({payload,targetIds:["b"],attacks});
    assert.equal(meta("b").hp,left);
    assert.ok(!marked() && !active());
  }
});
const marked=()=>graveAttack(items[0],items[2],key);
const active=()=>meta("c").classFeatureState.instances.some(c=>c.featureId===GRAVE_PATH && c.active!==false);
test("CH8f · solo il primo colpo alleato, con rimozione sulla fonte e Annulla",async()=>{
  await setup();
  await use();
  assert.ok(active());
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,0);
  assert.equal(pcAttackPreview(options()).total,10);
  await apply("miss");
  assert.ok(marked());
  await apply();
  assert.equal(meta("b").hp,20);
  assert.ok(!marked());
  assert.ok(!active());
  assert.equal(pcAttackPreview(options()).total,5);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("b").hp,30);
  assert.ok(marked() && active());
});
test("CH8f · niente vulnerabilità su TS o attaccante ostile",async()=>{
  await setup({},"enemy");
  await use();
  assert.deepEqual(attackDefensesFor({},null,items[2],key,[],items[0]),{});
  assert.deepEqual(graveHit(null,items[2],key,"hit"),[]);
  assert.equal(pcAttackPreview(options()).total,5);
  await apply();
  assert.equal(meta("b").hp,25);
  assert.ok(marked());
});
test("CH8f · resistenza prima della vulnerabilità, immunità prevalente e un solo raddoppio",async()=>{
  for (const [field,total] of [["resistances",4],["immunities",0],["vulnerabilities",10]]) {
    await setup({[field]:["slashing"]},"pc");
    await use();
    assert.equal(pcAttackPreview(options("critical")).total,total,field);
    await apply("critical");
    assert.equal(meta("b").hp,30-total);
    assert.ok(!marked());
  }
});
test("CH8f · impedisce l’azione fuori turno o con Accecato",async()=>{
  await setup();
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round:1,current:1}});
  await assert.rejects(use());
  await setup();
  meta("c").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  await assert.rejects(use(),/vedere/);
});
