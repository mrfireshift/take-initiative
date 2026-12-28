import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,items,sdk,failNextWrite} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {runEffectsMutation}=await import("../src/effectsMutations.js");
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
const {monkAttackChoices}=await import("../src/monkTurn.js");
const {consoleDashCount}=await import("../src/pcAttackTurnDashCore.js");
test.after(cleanup);
const subclassId="ranger-signore-delle-bestie";
const featureId=subclassId+"-compagno-del-ranger";
const turn={order:["r","t"],current:0,round:2};
const setTurn=(current=0,round=2)=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,current,round}});
const command=(kind,bonus=false,extra={})=>runtime.commandCompanion("r",{kind,bonus,...extra});
const get=id=>items.find(i=>i.id===id);
const pills=id=>meta(id).conditions?.instances || [];
const active=(id,name)=>pills(id).find(c=>c.condition===name && c.active!==false);
const state=id=>meta(id).pcAttackState?.monkTurn;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(level=7) {
  await reset([token("r",{attitude:"pc",inInitiative:true,initiative:15,
    initiativeCard:{characterBuild:[{classId:"ranger",level,subclassId}]}}),
    token("b",{attitude:"ally",hp:8,hpMax:8,creatureType:"bestia"}),
    token("t",{attitude:"enemy",inInitiative:true})]);
  await setTurn();
  await runtime.activateClassFeature({featureId,sourceId:"r",targetIds:["b"]});
}
const bite={id:"bite",label:"Morso",kind:"attack",range:"melee",attackBonus:4,components:[{type:"piercing",formula:"2d4+2"}]};
const roll=(id,mode,extra={})=>({sourceItem:get(id),targetItem:get("t"),turnState:turn,monkMode:mode,
  attackInstanceId:"hit-"+id+"-"+(state(id)?.attacks || 0),outcome:"hit",action:bite,amounts:{c1:3},componentAmounts:{c1:3},...extra});
test("La riga PHB usa il compagno legato e addebita al Ranger l’azione, senza aggiungere un turno",async()=>{
  await scene();
  const {rangerTrackerCompanions}=await import("../src/rangerCompanionTracker.js");
  const {companionPanelModel}=await import("../src/companionConsole.js");
  const {choiceRequest}=await import("../src/pcAttackChoiceFields.js");
  assert.equal(rangerTrackerCompanions(items,{isGM:true}).get("r").itemId,"b");
  assert.equal(rangerTrackerCompanions(items).get("r").actorActions,false);
  const values={order:"attack"};
  const model=companionPanelModel({item:get("b"),companionOwner:get("r"),turnState:turn},values);
  assert.deepEqual(model.modes,[]);
  const request=choiceRequest(model.form,values,"r");
  assert.equal(request.args[1].bonus,false);
  await runtime.commandCompanion(...request.args);
  assert.equal(state("r").rangerOrder.beastId,"b");
  assert.equal(state("b").beastOrder.ownerId,"r");
});
async function attack(id,mode) {
  const request=roll(id,mode);
  const preview=pcAttackPreview(request);
  assert.ok(preview.ready,preview.blocker);
  const {operations,options}=buildPcAttackMutation(request);
  const result=await runEffectsMutation(operations,{...options,sceneEpoch:currentSceneEpoch()});
  assert.equal(result.status,"applied",JSON.stringify(result.conflicts));
}

test("R6b · un solo comando nel turno del Ranger, dal 7° anche bonus. Annullamento di entrambi",async()=>{
  await scene(6);
  await assert.rejects(command("dash",true),/7|Straordinario/);
  await setTurn(1);
  await assert.rejects(command("dash"),/turno/);
  await setTurn();
  await command("dash");
  assert.equal(consoleDashCount(get("b"),"2:0:r"),1);
  assert.equal(state("r").actionFeature,featureId);
  assert.equal(active("b","Schivata"),undefined);
  await undo();
  assert.equal(consoleDashCount(get("b"),"2:0:r"),0);
  assert.ok(!state("r"));
  await scene();
  await command("disengage",true);
  assert.ok(state("r").bonus);
  assert.ok(!state("r").actionFeature);
  assert.equal(active("b","Disimpegno").expiry.actorId,"r");
  await assert.rejects(command("attack"),/già/);
  await setTurn(0,3);
  await command("help",true,{mode:"attack",targetId:"t"});
  const help=pills("t").find(c=>c.sourceId==="b");
  assert.equal(help.expiry.actorId,"r");
  await undo();
  assert.ok(!pills("t").some(c=>c.sourceId==="b"));
});

test("R6b · l’ordine di Attacco non usa reazioni, Furia Bestiale, singolo attacco del Ranger con Attacco Extra",async()=>{
  for (const level of [3,5,11]) {
    await scene(level);
    await assert.rejects(command("attack",true));
    await command("attack");
    const choices=id=>monkAttackChoices(get(id),turn,bite,get("t")).map(c=>c.id);
    assert.ok(choices("b").includes("companion"));
    assert.equal(choices("r").includes("with-companion"),level>=5);
    assert.ok(!choices("r").includes("attack"));
    if(level>=5) await attack("r","with-companion");
    assert.ok(!choices("r").includes("with-companion"));
    await attack("b","companion");
    if(level>=11) await attack("b","companion");
    assert.ok(!choices("b").includes("companion"));
    assert.throws(()=>buildPcAttackMutation(roll("b","companion")),/attacchi|ordine/i);
    assert.ok(!active("b","Reazione usata"));
    assert.ok(!active("r","Reazione usata"));
    await undo();
    assert.ok(choices("b").includes("companion"));
  }
});

test("R6b · nessuna spesa con bersaglio mancante, ordine non valido, bestia a terra o conflitto",async()=>{
  await scene();
  await assert.rejects(command("help",false,{mode:"check"}));
  await assert.rejects(command("hide"));
  meta("b").hp=0;
  await assert.rejects(command("dash"));
  meta("b").hp=1;
  failNextWrite();
  await assert.rejects(command("attack"));
  assert.ok(!state("r"));
  assert.ok(!state("b"));
  await command("attack");
  await assert.rejects(command("dash",true));
  assert.throws(()=>buildPcAttackMutation(roll("b","companion",{useReaction:true})));
  assert.throws(()=>buildPcAttackMutation(roll("b","companion",{turnState:{...turn,current:1}})));
});

test("R6b · alla fine del turno senza ordini Schivata, un ordine la sospende, il legame la rimuove",async()=>{
  const {advanceTurnBoundaryEffects}=await import("../src/effectsMutations.js");
  const end=(round,id="r")=>advanceTurnBoundaryEffects(["r","t"],[{phase:"end",actorId:id,turnKey:round+":0:"+id}]);
  await scene();
  await end(2,"t");
  assert.ok(!active("b","Schivata"));
  await end(2);
  assert.ok(active("b","Schivata"));
  await setTurn(0,3);
  await command("attack");
  assert.ok(!active("b","Schivata"));
  await undo();
  assert.ok(active("b","Schivata"));
  await command("disengage");
  await end(3);
  assert.ok(!active("b","Disimpegno"));
  assert.ok(!active("b","Schivata"));
  await end(4);
  assert.ok(active("b","Schivata"));
  const instance=meta("r").classFeatureState.instances.find(i=>i.featureId===featureId);
  await runtime.deactivateClassFeature("r",instance.instanceId);
  assert.ok(!active("b","Schivata"));
});

test("R6b · Aiutare al tiro per colpire richiede un nemico vicino, la prova può aiutare il Ranger",async()=>{
  await scene();
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  get("t").position.x=500;
  await assert.rejects(command("help",false,{mode:"attack",targetId:"t"}),/1,5 m/);
  assert.ok(!state("r"));
  await command("help",false,{mode:"check",targetId:"r"});
  assert.ok(pills("r").some(c=>c.sourceId==="b" && c.expiry.actorId==="r"));
});

test("R6b · il compagno senza turno autonomo recupera la reazione all’inizio del turno del Ranger",async()=>{
  const {planReactionSpend,hasReactionUsed}=await import("../src/reactionTrackerCore.js");
  const {advanceTurnBoundaryEffects}=await import("../src/effectsMutations.js");
  await scene();
  await setTurn(1);
  const spend=planReactionSpend({casterId:"b",conditions:meta("b").conditions,initiativeState:{...turn,current:1}});
  await runEffectsMutation(spend.operations,{targetIds:["b"],sceneEpoch:currentSceneEpoch()});
  assert.equal(hasReactionUsed(meta("b").conditions),true);
  const start=id=>advanceTurnBoundaryEffects(["r","t"],[{phase:"start",turnKey:"3:0:"+id,actorId:id}]);
  await start("t");
  assert.equal(hasReactionUsed(meta("b").conditions),true);
  await start("r");
  assert.equal(hasReactionUsed(meta("b").conditions),false);
});

test("R6b · Multiattacco richiede Furia Bestiale, una voce in scheda e il conteggio confermato dal GM",async()=>{
  for (const level of [10,11]) {
    await scene(level);
    const multi=()=>command("attack",false,{multiattack:3});
    await assert.rejects(multi());
    meta("b").initiativeCard={monster:{multiattack:"Tre colpi con le armi indicate."}};
    if (level===10) { await assert.rejects(multi());continue; }
    await assert.rejects(command("attack",false,{multiattack:0}));
    await multi();
    assert.equal(state("b").beastOrder.limit,3);
    for(let i=0;i<3;i++) await attack("b","companion");
    assert.throws(()=>buildPcAttackMutation(roll("b","companion")),/attacchi/);
  }
});

test("F2 · una conferma vecchia non spende il turno né comanda il sostituto",async()=>{
  await scene(11);
  const instanceId=meta("r").classFeatureState.instances.find(i=>i.featureId===featureId).instanceId;
  const expected={instanceId,beastId:"b",featureId,expectedTurn:"2:0:r",companionKey:meta("r").rangerCompanion.key};
  for(const stale of [{beastId:"t"},{featureId:"altra"},{companionKey:"altro"},{expectedTurn:"1:0:r"}]) {
    await assert.rejects(command("dash",true,{...expected,...stale}),/legame|turno/i);
    assert.equal(state("r"),undefined);
    assert.equal(state("b"),undefined);
  }
  meta("r").rangerCompanion.key="cambiato";
  await assert.rejects(command("attack",false,expected),/legame/i);
  assert.equal(state("b"),undefined);
});

async function consoleChoice(id,values={},targetIds=[]) {
  const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
  const {pcAttackFeatureForm,pcAttackFeatureState,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const item=items.find(i=>i.id==="r"),owner=meta("r"),card=owner.initiativeCard;
  const enabled=getEnabledClassFeatures(card);
  const state=pcAttackFeatureState(card,owner.classFeatureState,enabled,turn.round);
  const feature=enabled.find(f=>f.id===id);
  const form=pcAttackFeatureForm(feature,state,{item,meta:owner,card,values,turnState:turn,companionItems:items});
  return {form,request:pcAttackFeatureRequest(feature,form,values,{sourceId:"r",targetIds})};
}

test("F2 · Aiutare dalla console vincola costo, bersaglio e compagno fuori iniziativa",async()=>{
  await scene(7);
  const values={order:"help-check",orderCost:"bonus"};
  for (const targets of [[],["r","t"],["b"]]) assert.ok((await consoleChoice(featureId,values,targets)).request.error);
  const {form,request}=await consoleChoice(featureId,values,["r"]);
  assert.equal(form.label,"Dai ordine");
  assert.equal(request.fn,"commandCompanion");
  assert.equal(request.args[1].targetId,"r");
  await runtime[request.fn](...request.args);
  assert.equal(state("r").bonus,featureId);
  assert.equal(state("b").beastOrder.kind,"help");
  assert.match((await consoleChoice(featureId,values,["r"])).form.disabledReason,/già ricevuto/);
  await undo();
  assert.ok(!state("r"));
  const link=pills("b").find(c=>c.effectId===featureId);
  link.sourceId="altro";
  assert.equal((await consoleChoice(featureId,values,["r"])).form.kind,"sheet");
  await assert.rejects(runtime[request.fn](...request.args),/legame/);
});

test("F2 · il Multiattacco richiede Furia, scheda e numero di attacchi, mai il bonus",async()=>{
  await scene(11);
  const values={order:"attack-multi"};
  assert.ok((await consoleChoice(featureId,values)).request.error);
  meta("b").initiativeCard={monster:{multiattack:"Tre attacchi."}};
  assert.ok((await consoleChoice(featureId,values)).request.error);
  const {request}=await consoleChoice(featureId,{...values,multiattack:3});
  assert.equal(request.args[1].bonus,false);
  assert.equal(request.args[1].multiattack,3);
});
