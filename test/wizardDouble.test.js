import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {reactionPromptCandidates} from "../src/reactionPromptView.js";
import {hasReactionUsed} from "../src/reactionTrackerCore.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {adjustClassFeatureResource,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const sub="mago-scuola-di-illusione",featureId=sub+"-sosia-illusorio";
const state={order:["a","m","v","b"],current:0,round:2};
const event={trigger:"targeted",attackerId:"a",targetIds:["m"],range:"ranged",rangeFeet:{normal:30,long:90},attackRoll:true};
const meters=(a,b)=>Math.abs(a.position.x-b.position.x)/100;
const offer=(change={},distance=meters)=>reactionPromptCandidates({event:{...event,...change},items,state,distance},"before")
  .find(c=>c.reactionId==="illusory-self");
const scene=async(level=10)=>{
  const card={characterBuild:[{classId:"mago",level,subclassId:sub}],abilityModifiers:{int:4}};
  await reset([token("m",{hp:22,inInitiative:true,attitude:"pc",initiativeCard:card}),
    token("a",{hp:20,inInitiative:true,attitude:"enemy"}),token("v",{hp:31,inInitiative:true,attitude:"ally"}),
    token("b",{inInitiative:true,attitude:"enemy"})]);
  items[0].position.x=900;
  items[2].position.x=150;
  items[3].position.x=300;
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

const pool=featureId+"-usi";
const count=()=>meta("m").classFeatureState?.resources?.[pool]?.current ?? 1;
const use=(candidate)=>useReactionFeature({sourceId:"m",featureId,expectedTurn:candidate.expectedTurn});
test("MG6d · Sosia Illusorio prima del tiro contro il Mago, senza requisiti di vista o portata",async()=>{
  await scene(9);
  assert.ok(!offer());
  await scene();
  assert.equal(offer({},()=>null).featureId,featureId);
  for(const change of [{targetIds:["a"]},{trigger:"hit"},{trigger:"miss"},{attackRoll:false},{groupAttack:true}]) assert.ok(!offer(change));
  meta("m").conditions={version:2,instances:[{id:"old",condition:"Accecato",active:true}]};
  assert.ok(offer());
  meta("m").conditions.instances[0].condition="Incapacitato";
  assert.ok(!offer());
});
test("MG6d · un solo uso insieme alla reazione, Annulla, riposi e controllo del turno",async()=>{
  await scene();
  const candidate=offer();
  assert.ok(candidate.expectedTurn);
  await sdk.scene.setMetadata({[ID+"/state"]:{...state,current:1}});
  assert.equal((await use(candidate)).ok,false);
  assert.equal(count(),1);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  const result=await use(candidate);
  assert.ok(result.ok,result.message);
  assert.ok(hasReactionUsed(meta("m").conditions));
  assert.equal(count(),0);
  assert.ok(!offer());
  assert.equal((await use(candidate)).ok,false);
  await undo();
  assert.equal(count(),1);
  assert.ok(offer());
  assert.ok((await use(candidate)).ok);
  meta("m").conditions={};
  assert.ok(!offer());
  assert.equal((await use(candidate)).ok,false);
  assert.ok(!hasReactionUsed(meta("m").conditions));
  await shortRestClassFeatureResources("m");
  assert.ok(offer());
  await use(candidate);
  await resetClassFeatureResources("m",{longRest:true});
  assert.equal(count(),1);
});
test("MG6d · il comando manuale indica cosa fare e rifiuta l’uso sul profilo errato",async()=>{
  await scene();
  const feature=getClassFeatureDefinition(featureId);
  const view=pcAttackFeatureForm(feature,{},{item:items[0],sourceId:"m",card:meta("m").initiativeCard,turnState:state,reaction:{inCombat:true}});
  assert.equal(view.label,"Interponi il sosia");
  const request=pcAttackFeatureRequest(feature,view,{},{sourceId:"m"});
  assert.equal(request.fn,"adjustClassFeatureResource");
  await assert.rejects(adjustClassFeatureResource("a",pool,{delta:-1},{featureId}));
  assert.ok(!hasReactionUsed(meta("a").conditions));
});
