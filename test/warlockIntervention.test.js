import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
const { resolvePactIntervention } = await import("../src/classFeatureRuntime.js");
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { INVEST, PROTECT, REBUKE } from "../src/warlockLinks.js";
import { INVOCATIONS, PACT } from "../src/warlockOptions.js";

test.after(cleanup);
const trigger = (featureId, extra={}) => resolvePactIntervention({sourceId:"w",featureId,...extra});
const undo = async () => history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

async function scene(feature, boon, field, target, hp=10) {
  const links = [{field,id:"a",name:"Ada"}];
  const initiativeCard = { characterBuild:[{classId:"warlock",level:12}], classFeaturesConfigured:true,
    enabledClassFeatureIds:[INVOCATIONS,feature,PACT,PACT+"-patto-"+boon],
    spellbook:{pact:{[field]:field==="protected"?["Ada"]:"Ada",links}} };
  await reset([token("w",{initiativeCard}),token("a",{hp,hpMax:20,attitude:"pc"}),token("b",{hp:9,hpMax:10})]);
  items[1].position.x = 100;
  items[2].position.x = 300;
  sdk.player.getSelection = async () => [target];
  sdk.scene.grid = {getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{order:["b","w","a"],current:0,round:2}});
}

test("W11 · Dono del Protettore spende un solo uso, Annulla ripristina PF e pagina",async()=>{
  await scene(PROTECT,"del-tomo","protected","a",0);
  const uses = () => meta("w").classFeatureState?.resources?.[PROTECT+"-usi"]?.current ?? 1;
  await trigger(PROTECT);
  assert.deepEqual([meta("a").hp,uses()],[1,0]);
  await undo();
  assert.deepEqual([meta("a").hp,uses()],[0,1]);
});

test("W11 · niente doppia scrittura su due token sincronizzati dello stesso personaggio",async()=>{
  await scene(PROTECT,"del-tomo","protected","a",0);
  meta("w").actorProfileId = meta("a").actorProfileId = "actor_same";
  await assert.rejects(trigger(PROTECT),/stesso personaggio/);
  assert.equal(meta("a").hp,0);
  assert.equal(meta("w").classFeatureState,undefined);
});

test("W11 · Dono esaurito e nessun recupero rilanciandolo da Adepto",async()=>{
  await scene(PROTECT,"del-tomo","protected","a",0);
  const card = meta("w").initiativeCard;
  card.enabledClassFeatureIds = card.enabledClassFeatureIds.filter(id=>id!==PROTECT);
  card.feats = [{id:"adepto-occulto",choice:{optionIds:["dono-del-protettore"]}}];
  await trigger(PROTECT);
  assert.equal(meta("a").hp,1);
  meta("a").hp = 0;
  await assert.rejects(trigger(PROTECT),/riposo lungo/);
  assert.equal(meta("a").hp,0);
});

test("W11 · Investitura assorbe prima i PF temporanei e non concede due reazioni",async()=>{
  await scene(INVEST,"della-catena","familiar","a");
  meta("a").tempHp = 2;
  await trigger(INVEST,{damage:9});
  assert.deepEqual([meta("a").hp,meta("a").tempHp || 0],[8,0]);
  await assert.rejects(trigger(INVEST,{damage:9}),/reazione/);
  await undo();
  assert.deepEqual([meta("a").hp,meta("a").tempHp],[10,2]);
  await trigger(INVEST,{damage:1});
  assert.equal(meta("a").hp,10);
});

test("W11 · Castigo applica danno e spinta con la reazione e un solo Annulla",async()=>{
  await scene(REBUKE,"del-talismano","wearer","b");
  await history.mountMovementHistoryWatcher();
  await trigger(REBUKE,{meters:3});
  assert.deepEqual([meta("b").hp,items[2].position.x],[5,500]);
  await assert.rejects(trigger(REBUKE),/reazione/);
  await undo();
  assert.deepEqual([meta("b").hp,items[2].position.x],[9,300]);
});

test("W11 · un raggio di Deflagrazione Respingente, movimento e danno annullabili insieme",async()=>{
  const {createPcAttackRuntime} = await import("../src/pcAttackExecution.js");
  const feature = INVOCATIONS+"-deflagrazione-respingente";
  await scene(feature,"del-tomo","protected","b");
  await history.mountMovementHistoryWatcher();
  const blast = { id:"ray",label:"Trucchetto",kind:"attack",source:{kind:"cantrip",spellIds:["eldritch-blast"]} };
  meta("w").initiativeCard.quickActions = [blast];
  meta("w").initiativeCard.spellbook.spellIds = ["eldritch-blast"];
  const runtime = createPcAttackRuntime({api:sdk,postDamage:async()=>[],refreshLabels:async()=>{},
    emitVisual:async()=>({sent:false}),emitFeature:async()=>({sent:false})});
  await runtime.executePcAttack({sourceId:"w",targetId:"b",actionId:blast.id,attackInstanceId:"ray-1",
    spellId:"eldritch-blast",outcome:"hit",componentAmounts:{c1:5},activations:[{id:feature,pushMeters:1.5}]});
  assert.deepEqual([meta("b").hp,items[2].position.x],[4,400]);
  await undo();
  assert.deepEqual([meta("b").hp,items[2].position.x],[9,300]);
});

test("Deflagrazione Respingente · una richiesta per raggio confermato, Undo per singolo colpo",async()=>{
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const feature=INVOCATIONS+"-deflagrazione-respingente";
  await scene(feature,"del-tomo","protected","b");
  meta("w").initiativeCard.quickActions=[{id:"ray",label:"Trucchetto",kind:"attack",source:{kind:"cantrip",spellIds:["eldritch-blast"]}}];
  meta("w").initiativeCard.spellbook.spellIds=["eldritch-blast"];
  const runtime=createPcAttackRuntime({api:sdk,postDamage:async()=>[],refreshLabels:async()=>{},
    emitVisual:async()=>({sent:false}),emitFeature:async()=>({sent:false})});
  const ray=(attackInstanceId,outcome,activations)=>runtime.executePcAttack({sourceId:"w",targetId:"b",actionId:"ray",
    attackInstanceId,spellId:"eldritch-blast",outcome,componentAmounts:{c1:1},activations});
  await ray("plain","hit",[]);
  assert.equal(meta("b").pendingSpellPushes,undefined);
  await ray("a","hit",[{id:feature}]);
  await ray("b","critical",[{id:feature}]);
  assert.deepEqual(meta("b").pendingSpellPushes.map(p=>[p.mode,p.remaining]),[["straight",3],["straight",3]]);
  assert.equal(items[2].position.x,300);
  await undo();
  assert.equal(meta("b").pendingSpellPushes.length,1);
  await undo();
  assert.equal(meta("b").pendingSpellPushes,undefined);
});

test("Stretta di Hadar · attrazione una volta nel proprio turno, Undo restituisce l’uso",async()=>{
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const feature=INVOCATIONS+"-stretta-di-hadar";
  await scene(feature,"del-tomo","protected","b");
  meta("w").initiativeCard.quickActions=[{id:"ray",label:"Trucchetto",kind:"attack",source:{kind:"cantrip",spellIds:["eldritch-blast"]}}];
  meta("w").initiativeCard.spellbook.spellIds=["eldritch-blast"];
  const runtime=createPcAttackRuntime({api:sdk,postDamage:async()=>[],refreshLabels:async()=>{},
    emitVisual:async()=>({sent:false}),emitFeature:async()=>({sent:false})});
  const ray=attackInstanceId=>runtime.executePcAttack({sourceId:"w",targetId:"b",actionId:"ray",
    attackInstanceId,spellId:"eldritch-blast",outcome:"hit",componentAmounts:{c1:1},activations:[{id:feature}]});
  await assert.rejects(ray("fuori-turno"));
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{order:["b","w","a"],current:1,round:2}});
  await ray("prima");
  assert.deepEqual(meta("b").pendingSpellPushes.map(p=>[p.mode,p.remaining]),[["pull",3]]);
  await assert.rejects(ray("seconda"));
  await undo();
  assert.equal(meta("b").pendingSpellPushes,undefined);
  await ray("ripetuta");
  assert.equal(meta("b").pendingSpellPushes.length,1);
});

test("Grimorio · solo i raggi a segno con supplica abilitata, un solo Undo per il lancio",async()=>{
  const {executeSpellCastRecord}=await import("../src/spellCastRecord.js");
  const feature=INVOCATIONS+"-deflagrazione-respingente";
  await scene(feature,"del-tomo","protected","b");
  meta("w").initiativeCard.spellbook.spellIds=["eldritch-blast"];
  const spellId="eldritch-blast",casterId="w",ids=["b","a"];
  await executeSpellCastRecord({spell:{id:spellId},casterId,targetIds:ids,commandId:"multi",
    castContext:{attackVisual:{spellId,casterId,ids,n:3,picks:{0:"hit-0",1:"miss-1",2:"hit-0"}}}});
  assert.equal(meta("a").pendingSpellPushes,undefined);
  assert.deepEqual(meta("b").pendingSpellPushes.map(p=>p.event),["multi:0","multi:2"]);
  await undo();
  assert.equal(meta("b").pendingSpellPushes,undefined);
});

import { reactionCandidates } from "../src/reactionCandidatesCore.js";
import { pcAttackFeatureEntries } from "../src/pcAttackPickerCore.js";
import { pcAttackFeatureForm,pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";

for(const [featureId,boon,field,targetId] of [[REBUKE,"del-talismano","wearer","b"],
  [INVEST,"della-catena","familiar","a"],[PROTECT,"del-tomo","protected","a"]]) {
  test("D4 · avviso e azione diretta per il legame effettivo · "+field,async()=>{
    await scene(featureId,boon,field,targetId,featureId===PROTECT?0:10);
    const card=meta("w").initiativeCard,feature=getClassFeatureDefinition(featureId);
    meta("w").attitude="pc";
    items[2].name=items[1].name;
    const event=target=>({attackerId:"b",targetIds:[target],trigger:featureId===REBUKE?"hit":"damage",
      attackRoll:true,confirmedDamage:["a"],attackInstanceId:"hit"});
    const offers=id=>reactionCandidates(event(id),{items,state:{round:1,current:0,order:["b","w","a"]},distance:()=>4.5})
      .candidates.filter(c=>c.featureId===featureId);
    assert.equal(offers("b").length,0);
    assert.equal(offers("a").length,1);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===featureId)?.mode,"activate");
    const form=pcAttackFeatureForm(feature,{}, {card,sourceId:"w",creatures:items});
    const send=(v,ids=[targetId])=>pcAttackFeatureRequest(feature,form,v,{sourceId:"w",targetIds:ids});
    assert.ok(send({}).error);
    const request=send({confirm:true,meters:"0",damage:9});
    assert.equal(request.fn,"resolvePactIntervention");
    assert.equal(request.params.targetId,targetId);
    if(featureId!==REBUKE) assert.ok(send({confirm:true,damage:9},["b"]).error);
    card.spellbook.pact.links[0].id="gone";
    await assert.rejects(trigger(featureId,request.params));
    card.spellbook.pact.links[0].id="a";
    await trigger(featureId,request.params);
    assert.equal(meta(targetId).hp,featureId===REBUKE?5:featureId===INVEST?6:1);
    assert.equal(items[2].position.x,300);
  });
}

test("D4 · una reazione proposta non è spendibile dal Warlock a 0 PF o se non vede l’attaccante",async()=>{
  await scene(INVEST,"della-catena","familiar","a");
  meta("w").hp=0;
  await assert.rejects(trigger(INVEST,{damage:8}),/reazione/);
  assert.equal(meta("a").hp,10);
  await scene(REBUKE,"del-talismano","wearer","b");
  meta("w").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  await assert.rejects(trigger(REBUKE,{meters:0}),/vedere/);
  assert.equal(meta("b").hp,9);
});

test("D4 · l’avviso del Castigo scade quando il colpo è stato annullato dalla Cronologia",async()=>{
  await scene(REBUKE,"del-talismano","wearer","b");
  await assert.rejects(trigger(REBUKE,{attackInstanceId:"old",attackerId:"b",targetId:"b",linkedId:"a",meters:0}),/colpo/i);
  assert.equal(meta("b").hp,9);
});

test("E1 · il rinnovo dello Sguardo richiede l’azione e la stessa istanza ancora attiva",async()=>{
  const {GAZE}=await import("../src/warlockCombat.js");
  const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
  const initiativeCard={characterBuild:[{classId:"warlock",level:12}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[INVOCATIONS,GAZE]};
  const prior={featureId:GAZE,instanceId:"g",sourceId:"w",targetIds:["w"],startedRound:1};
  await reset([token("w",{initiativeCard,attitude:"pc",inInitiative:true,classFeatureState:{instances:[prior]}})]);
  const turn=current=>sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{order:["b","w"],current,round:2}});
  const renew=()=>activateClassFeature({sourceId:"w",featureId:GAZE,renewInstanceId:"g"});
  await turn(0);
  await assert.rejects(renew(),/turno/);
  await turn(1);
  meta("w").classFeatureState.instances[0].expiresRound=1;
  await assert.rejects(renew(),/terminato/);
  delete meta("w").classFeatureState.instances[0].expiresRound;
  meta("w").pcAttackState={version:1,monkTurn:{turnKey:"2:1:w",actionFeature:"other"}};
  await assert.rejects(renew(),/già usata/);
  delete meta("w").pcAttackState;
  await renew();
  assert.equal(meta("w").pcAttackState.monkTurn.actionFeature,GAZE);
  assert.notEqual(meta("w").classFeatureState.instances[0].instanceId,"g");
  await undo();
  assert.equal(meta("w").classFeatureState.instances[0].instanceId,"g");
  assert.ok(!meta("w").pcAttackState?.monkTurn?.actionFeature);
});
