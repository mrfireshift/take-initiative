import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {MAJESTY} from "../src/bardSongs.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","a"],current:0,round:2},spells=ID+"/spells",conc=ID+"/concentration";
const card={characterBuild:[{classId:"bardo",subclassId:"bardo-collegio-dell-incanto",level:6}],abilityModifiers:{cha:3}};
const setTurn=async t=>sdk.scene.setMetadata({[ID+"/state"]:t});
async function setup(){
  await reset([token("b",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{inInitiative:true})]);
  await setTurn(turn);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
}
const feature=getClassFeatureDefinition(MAJESTY);
const active=()=>meta("b").classFeatureState?.instances?.filter(i=>i.featureId===MAJESTY) || [];
const form=(t=turn)=>pcAttackFeatureForm(feature,{active:{[MAJESTY]:active()}},
  {item:items[0],card,selectedItems:[items[1]],turnState:t});
const request=(t=turn,v={})=>pcAttackFeatureRequest(feature,form(t),{word:"fermo",outcome:"passed",...v},{sourceId:"b",targetIds:["a"]});
const cast=async(t=turn,v={})=>{
  const r=request(t,v);
  assert.ok(r.params,r.error);
  await activateClassFeature(r.params);
};
const commands=()=>meta("a")[spells]?.filter(s=>s.spellId==="command") || [];
const use=()=>meta("b").classFeatureState?.resources?.[MAJESTY+"-usi"]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("BD5c · Comando senza slot anche al primo turno. Un solo uso e tempo residuo conservato",async()=>{
  await setup();
  const old=request().params;
  await cast();
  const [instance]=active();
  assert.ok(instance && Object.values(meta("b")[conc]).some(e=>e.instanceId===instance.instanceId));
  assert.equal(use(),0);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"majesty");
  assert.equal(commands().length,0);
  assert.ok(form().disabledReason);
  await assert.rejects(activateClassFeature(old));
  const later={...turn,round:3};
  await setTurn(later);
  await cast(later,{word:"supplica",outcome:"failed"});
  assert.equal(commands().length,1);
  assert.equal(commands()[0].expiry.mode,"turn-end");
  assert.equal(commands()[0].name,"Comando · Supplica");
  assert.equal(meta("a").conditions.instances.find(c=>c.condition==="Prono").activation.mode,"turn-start");
  assert.deepEqual(active(),[instance]);
  assert.equal(use(),0);
  await undo();
  assert.equal(commands().length,0);
  assert.equal(active().length,1);
  await deactivateClassFeature("b",instance.instanceId);
  assert.equal(active().length,0);
  assert.ok(!Object.values(meta("b")[conc] || {}).length);
});

test("BD5c · solo il fascino del Bardo fa fallire il tiro, la concentrazione e il Comando scadono separatamente",async()=>{
  await setup();
  const charm=sourceId=>{meta("a").conditions={version:2,instances:[{id:"old",condition:"Affascinato",active:true,sourceId}]};};
  charm("c");
  assert.ok(form().fields.some(f=>f.id==="outcome"));
  const stale=request().params;
  charm("b");
  assert.ok(!form().fields.some(f=>f.id==="outcome"));
  await assert.rejects(activateClassFeature(stale),/fascino/);
  await cast();
  assert.equal(commands().length,1);
  requireAppliedEffectsMutation(await apply([{type:"concentration:break",casterIds:["b"]}]));
  assert.equal(active().length,0);
  assert.equal(commands().length,1);
  assert.equal(use(),0);
});

test("BD5c · lancio, sostituzione di concentrazione, bersagli e Annulla",async()=>{
  await setup();
  meta("a").creatureType="undead";
  await assert.rejects(cast(),/non morti/);
  meta("a").creatureType="humanoid";
  items[1].position.x=2600;
  await assert.rejects(cast());
  items[1].position.x=0;
  const previous={fog:{name:"Nebbia",spellId:"fog-cloud",instanceId:"fog",targets:["b"]}};
  meta("b")[conc]=previous;
  assert.ok(request().error);
  assert.ok(form({...turn,current:1}).disabledReason);
  await cast(turn,{replace:true});
  assert.ok(!meta("b")[conc].fog);
  await undo();
  assert.ok(!active().length);
  assert.deepEqual(meta("b")[conc],previous);
  assert.equal(use()??1,1);
});
