import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,reset,token,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {VISIONS} from "../src/clericOptions.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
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
