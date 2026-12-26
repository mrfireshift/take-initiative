import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,reset,token,meta,history,sdk,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {VISIONS,READ_THOUGHTS,CLERIC_CHANNEL} from "../src/clericOptions.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,deactivateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources,takeGroupRest}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a"],current:0,round}});
const read=mode=>activateClassFeature({sourceId:"c",featureId:READ_THOUGHTS,mode,targetIds:["a"]});
async function reading(){
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    token("a",{attitude:"pc",actorProfileId:"actor_b",inInitiative:true,initiativeCard:{actorProfileId:"actor_b"}})]);
  await turn();
}
test("CH6b · TS superato, un’azione e un uso. Il vincolo sopravvive al riposo breve e all’archivio",async()=>{
  const {actorStateFromMeta,actorStateRestoreMeta,sameActorState}=await import("../src/actorStateArchiveCore.js");
  await reading();
  await assert.rejects(read(),/TS/);
  await read("passed");
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,READ_THOUGHTS);
  assert.equal(meta("c").classFeatureState.instances.length,0);
  assert.ok(!meta("a").conditions?.instances?.length);
  assert.deepEqual(meta("c").readThoughtsExcluded,["actor:actor_b"]);
  const saved=actorStateFromMeta(meta("c"));
  assert.deepEqual(actorStateRestoreMeta({},saved).readThoughtsExcluded,["actor:actor_b"]);
  assert.ok(!sameActorState(saved,{...saved,readThoughtsExcluded:[]}));
  await turn(2);
  await shortRestClassFeatureResources("c");
  await assert.rejects(read("failed"),/riposo lungo/);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,2);
  await resetClassFeatureResources("c",{longRest:true});
  assert.equal(meta("c").readThoughtsExcluded,undefined);
  await read("failed");
  assert.equal(meta("a").conditions.instances[0].condition,"Lettura del Pensiero");
  const active=meta("c").classFeatureState.instances[0];
  assert.equal(active.expiresRound-active.startedRound+1,10);
});

test("CH6b · Annulla e riposo di gruppo del Chierico tolgono l’esclusione",async()=>{
  await reading();
  await read("passed");
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(!meta("c").readThoughtsExcluded);
  await read("passed");
  await takeGroupRest({sourceIds:["a"],longRest:true});
  assert.ok(meta("c").readThoughtsExcluded?.length);
  await takeGroupRest({sourceIds:["c"],longRest:true});
  assert.ok(!meta("c").readThoughtsExcluded);
});

const suggest=(instanceId,focus="")=>deactivateClassFeature("c",instanceId,{suggestion:{focus}});
test("CH6c · Suggestione termina la lettura, nessun altro TS o slot, una sola azione e Annulla",async()=>{
  await reading();
  const {instance}=await read("failed");
  await assert.rejects(suggest(instance.instanceId),/zione già usata/);
  const resources=structuredClone(meta("c").classFeatureState.resources);
  await turn(2);
  await assert.rejects(suggest(instance.instanceId,"vecchia"),/concentrazione/);
  await suggest(instance.instanceId);
  assert.deepEqual(meta("c").classFeatureState.resources,resources);
  assert.equal(meta("c").classFeatureState.instances.length,0);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,READ_THOUGHTS);
  assert.equal(Object.values(meta("c")[conc])[0].spellId,"suggestion");
  assert.equal(meta("a")[spells][0].turns,4800);
  assert.deepEqual(meta("a").conditions.instances.filter(c=>c.active!==false).map(c=>c.effectId),["suggestion-compelled"]);
  await assert.rejects(suggest(instance.instanceId),/attiva/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("c").classFeatureState.instances[0].instanceId,instance.instanceId);
  assert.equal(Object.values(meta("c")[conc] || {}).length,0);
  assert.ok(meta("a").conditions.instances.some(c=>c.effectId===READ_THOUGHTS));
});

test("CH6c · entro 18 m si legge, oltre 9 m non si lancia Suggestione",async()=>{
  await reading();
  items.find(i=>i.id==="c").position={x:0,y:0};
  items.find(i=>i.id==="a").position={x:900,y:0};
  const {instance}=await read("failed");
  await turn(2);
  await assert.rejects(suggest(instance.instanceId));
  assert.equal(meta("c").classFeatureState.instances[0].instanceId,instance.instanceId);
  items.find(i=>i.id==="a").position={x:100,y:0};
  await suggest(instance.instanceId);
});
test("CH6c · scadenza e sordità impediscono il lancio",async()=>{
  await reading();
  const {instance}=await read("failed");
  await turn(2);
  meta("a").conditions.instances.push({id:"deaf",condition:"Assordato",type:"manual",active:true});
  await assert.rejects(suggest(instance.instanceId),/sentirti/);
  meta("a").conditions.instances.pop();
  await turn(11);
  await assert.rejects(suggest(instance.instanceId),/attiva/);
  assert.equal(meta("c").classFeatureState.instances[0].instanceId,instance.instanceId);
});

const domain="chierico-dominio-della-conoscenza";
const conc=ID+"/concentration";
const spells=ID+"/spells";
const characterBuild=[{classId:"chierico",level:17,subclassId:domain},{classId:"guerriero",level:3}];
const setup=(extra={})=>reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},...extra})]);
const meditate=(minutes=3,focus="")=>activateClassFeature({sourceId:"c",featureId:VISIONS,meditation:{minutes,focus}});
const resource=()=>meta("c").classFeatureState?.resources[VISIONS+"-usi"]?.current;
test("CH6a · Conoscenze Secolari dura dieci minuti e consuma Incanalare senza chiedere competenze",async()=>{
  await setup();
  const id=domain+"-incanalare-divinita-conoscenze-secolari";
  assert.equal(getClassFeatureDefinition(id).duration.rounds,100);
  await activateClassFeature({sourceId:"c",featureId:id});
  const state=meta("c").classFeatureState;
  assert.equal(state.resources["chierico-incanalare-divinita-usi"].current,1);
  assert.equal(state.instances[0].expiresRound-state.instances[0].startedRound+1,100);
});

test("CH6a · Visioni usa la concentrazione e un solo uso, recuperato anche al riposo breve",async()=>{
  await setup();
  await assert.rejects(meditate(0),/minuti/);
  await meditate();
  assert.equal(resource(),0);
  assert.equal(meta("c")[spells].find(s=>s.spellId===VISIONS).turns,30);
  assert.equal(Object.values(meta("c")[conc])[0].spellId,VISIONS);
  assert.deepEqual(meta("c").classFeatureState.instances,[]);
  await assert.rejects(meditate(1,Object.values(meta("c")[conc])[0].instanceId));
  await shortRestClassFeatureResources("c");
  assert.equal(resource(),1);
});

test("CH6a · concentrazione cambiata e Annulla non lasciano una spesa",async()=>{
  await setup();
  await assert.rejects(meditate(1,"vecchia"),/concentrazione/);
  await meditate(1);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(Object.values(meta("c")[conc] || {}).length,0);
  assert.equal(resource() ?? 1,1);
});
