import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {CLERIC_CHANNEL,ORDER_DEMAND,orderSave} from "../src/clericOptions.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const card={characterBuild:[{classId:"chierico",level:17,subclassId:"chierico-dominio-dell-ordine"}],abilityModifiers:{wis:3}};
const turn=(round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round,current:0}});
async function setup(){
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a",{creatureType:"bestia"}),token("b",{creatureType:"plant"}),token("other",{creatureType:"undead"})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
}
test("CH9c2 · il critico consuma Ira con i danni, un solo Annulla ripristina entrambi",async()=>{
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const {ORDER_WRATH}=await import("../src/clericOptions.js");
  await setup();
  const action={id:"x",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
  Object.assign(meta("a"),{inInitiative:true,attitude:"ally",initiativeCard:{quickActions:[action]}});
  Object.assign(meta("b"),{attitude:"enemy",hp:40,hpMax:40});
  await activateClassFeature({sourceId:"c",featureId:ORDER_WRATH,targetIds:["b"]});
  const curse=()=>meta("b").conditions?.instances?.find(i=>i.effectId===ORDER_WRATH);
  const id=curse().id;
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round:1,current:1}});
  const shown=[];
  const runtime=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{},emitFeature:async event=>shown.push(event)});
  const {sceneIdentity}=await runtime.getPcAttackPresentation("a","x");
  const request={sourceId:"a",actionId:"x",attackInstanceId:"ira",sceneIdentity,targetId:"b",outcome:"critical",
    componentAmounts:{c1:7},orderRoll:{id,amount:19}};
  await runtime.executePcAttack(request);
  assert.deepEqual(shown.map(e=>[e.featureId,e.targetIds,e.facts,e.impactIds]),
    [[ORDER_WRATH,["b"],{cue:"spend"},undefined]]);
  assert.equal(meta("b").hp,14);
  assert.ok(!curse());
  await assert.rejects(runtime.executePcAttack({...request,orderRoll:{id,amount:18}}),/decisioni/);
  await undo();
  assert.equal(meta("b").hp,40);
  assert.equal(curse().id,id);
});
const {elderOffer,elderSpend,elderCastBlock}=await import("../src/elderCast.js");
const {planSpellCastCost}=await import("../src/spellSlotSpendCore.js");
const {getSpellDefinition}=await import("../src/spells-srd.js");
const {ORDER_LAW}=await import("../src/clericOptions.js");
const lawState={order:["c","a","b"],round:1,current:0};
const spell=getSpellDefinition("heroism");
const lawOffer=(id="heroism")=>elderOffer(itemsForLaw(),getSpellDefinition(id),1,true);
const itemsForLaw=()=>({id:"c",metadata:{[ID+"/meta"]:meta("c")}});
const cost=()=>planSpellCastCost({sourceId:"c",characterBuild:card.characterBuild,abilityModifiers:card.abilityModifiers,
  spellLevel:1,slotLevel:1,resources:meta("c").classFeatureState?.resources});
test("CH9b · solo Ammaliamento di livello con slot e tempo di un’azione",async()=>{
  await setup();
  const offer=lawOffer();
  assert.ok(offer);
  assert.ok(lawOffer("command"));
  assert.ok(lawOffer("bless"));
  for (const id of ["guiding-bolt","vicious-mockery","healing-word","shield"]) assert.ok(!lawOffer(id),id);
  assert.ok(!elderOffer(itemsForLaw(),spell));
  assert.throws(()=>elderSpend(itemsForLaw(),spell,lawState,offer),/Legge/);
  assert.throws(()=>elderSpend(itemsForLaw(),spell,{...lawState,current:1},offer,cost()),/turno/);
  meta("c").initiativeCard={...card,classFeaturesConfigured:true,enabledClassFeatureIds:[]};
  assert.ok(!lawOffer());
  assert.throws(()=>elderSpend(itemsForLaw(),spell,lawState,offer,cost()),/Legge/);
});
test("CH9b · slot, uso e azione bonus insieme, Annulla e limite di lancio",async()=>{
  await setup();
  const offer=lawOffer(),slot=cost();
  const spend=()=>elderSpend(itemsForLaw(),spell,lawState,offer,slot);
  const {lawCost,patch,checks}=spend();
  await apply([slot.operation,lawCost],{kind:"class-feature",operationId:"order",metadataPatches:[patch],sceneMetadataPreconditions:checks});
  const pools=meta("c").classFeatureState.resources;
  assert.equal(pools[ORDER_LAW+"-usi"].current,2);
  assert.equal(pools[slot.operation.pool.id].current,3);
  assert.equal(meta("c").pcAttackState.monkTurn.bonus,ORDER_LAW);
  assert.throws(spend,/bonus/);
  assert.match(elderCastBlock(itemsForLaw(),spell,lawState),/trucchetti/);
  await undo();
  assert.equal(meta("c").classFeatureState?.resources?.[ORDER_LAW+"-usi"]?.current ?? 3,3);
  assert.equal(meta("c").classFeatureState?.resources?.[slot.operation.pool.id]?.current ?? 4,4);
  assert.ok(!meta("c").pcAttackState?.monkTurn?.bonus);
});
const charm=targetIds=>activateClassFeature({sourceId:"c",featureId:ORDER_DEMAND,targetIds,mode:targetIds.length?"failed-targets":"no-targets"});
const active=id=>meta(id).conditions?.instances?.some(c=>c.effectId===ORDER_DEMAND && c.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH9a · bersagli, vista, durata e fine individuale al danno",async()=>{
  await setup();
  assert.match(orderSave(card),/CD 17/);
  meta("a").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  meta("a").conditions.instances.push({id:"deaf",condition:"Assordato",active:true});
  await assert.rejects(charm(["a"]),/né sente/);
  meta("a").conditions.instances.pop();
  meta("b").conditions={instances:[{id:"deaf",condition:"Assordato",active:true}]};
  const {instance}=await charm(["a","b"]);
  assert.ok(instance);
  assert.equal(meta("a").conditions.instances.find(c=>c.effectId===ORDER_DEMAND).expiry.mode,"turn-end");
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.ok(active("a") && active("b"));
  await apply([damage("a",1)],{operationId:"hit-a"});
  assert.ok(!active("a") && active("b"));
  await undo();
  assert.ok(active("a") && active("b"));
});
test("CH9a · il gruppo supera il tiro, nessun effetto, azione e un solo Incanalare",async()=>{
  await setup();
  await charm([]);
  assert.equal(meta("c").classFeatureState.instances.length,0);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,ORDER_DEMAND);
  await assert.rejects(charm(["a"]),/Azione/);
  await undo();
  assert.ok(!meta("c").pcAttackState);
});
