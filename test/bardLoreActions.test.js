import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {CUTTING,PEERLESS}=await import("../src/bardLore.js");
const {reactionCandidates,creatureCanReact}=await import("../src/reactionCandidatesCore.js");
const {adjustClassFeatureResource}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const turn={order:["b","e","a"],current:1,round:2};
const setup=async(level=14)=>{
  const initiativeCard={characterBuild:[{classId:"bardo",subclassId:"bardo-collegio-della-sapienza",level}],abilityModifiers:{cha:3}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),
    token("e",{attitude:"enemy",inInitiative:true}),token("a",{attitude:"pc",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const pool="bardo-ispirazione-bardica-usi";
const uses=()=>meta("b").classFeatureState?.resources?.[pool]?.current;
const words=(targetIds=["b"],meters=18)=>reactionCandidates({trigger:"damage",attackerId:"e",targetIds,damageTypes:["fire"]},
  {items,state:turn,distance:()=>meters}).candidates.filter(c=>c.reactionId==="cutting-words");
const status=(id,condition,extra={})=>{meta(id).conditions={instances:condition?[{condition,active:true,id:"st",...extra}]:[]};};
const spend=(id,targets=[])=>{
  const feature=getClassFeatureDefinition(id);
  const form=pcAttackFeatureForm(feature,{},{item:items[0],turnState:turn});
  const request=pcAttackFeatureRequest(feature,form,{},{sourceId:"b",targetIds:targets});
  assert.equal(request.fn,"adjustClassFeatureResource");
  return adjustClassFeatureResource(...request.args);
};

test("BD4a · anche sul Bardo stesso, un solo dado per tiro e portata riferita a chi tira",async()=>{
  await setup();
  assert.equal(words().length,1);
  assert.equal(words(["b","a"]).length,1);
  assert.equal(words(["a"],18.1).length,0);
  meta("e").attitude="pc";
  assert.equal(words().length,1);
  status("e","Assordato");
  assert.equal(words().length,0);
  status("e","");
  status("b","Accecato");
  assert.equal(words().length,0);
  status("b","");
  status("e","Aura",{mechanics:{conditionImmunities:["Affascinato"]},effectId:"paladino-giuramento-di-devozione-aura-di-devozione:area"});
  assert.equal(words().length,0);
  await assert.rejects(spend(CUTTING,["e"]),/immune/);
  assert.equal(uses(),undefined);
});

test("BD4a · prima della spesa ricontrolla udito e reazione. Annulla libera dado e reazione",async()=>{
  await setup();
  status("e","Assordato");
  await assert.rejects(spend(CUTTING,["e"]),/sentirti/);
  status("e","");
  await spend(CUTTING,["e"]);
  assert.equal(uses(),2);
  assert.ok(!creatureCanReact(items[0]));
  assert.equal(words().length,0);
  await assert.rejects(spend(CUTTING),/Reazione/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(creatureCanReact(items[0]));
  assert.equal(words().length,1);
});

test("BD4a · Abilità Impareggiabile al 14°, solo riserva, anche fuori dal turno",async()=>{
  await setup(13);
  await assert.rejects(spend(PEERLESS),/disponibile/);
  await setup();
  for(let n=2;n>=0;n--){
    await spend(PEERLESS);
    assert.equal(uses(),n);
    assert.ok(creatureCanReact(items[0]));
  }
  assert.equal(words().length,0);
  await assert.rejects(spend(PEERLESS));
});
