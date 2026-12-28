import test,{mock} from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";

let answers=[];
mock.module(new URL("../src/pluginDialog.js",import.meta.url).href,{namedExports:{
  askValue:async()=>answers.shift(),dismissQuestion:()=>{}
}});
mock.module(new URL("../src/reactionPromptOption.js",import.meta.url).href,{namedExports:{
  createReactionPromptOption:()=>({subscribe:async fn=>fn({enabled:true}),stop(){}})
}});
const {placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
const horizon="ranger-viandante-dell-orizzonte",slayer="ranger-uccisore-di-mostri";
const build=subclassId=>({characterBuild:[{classId:"ranger",level:11,subclassId}],spellSaveDC:15});
test.after(cleanup);
test("R8h · Colpo Distante intercettato prima del movimento, annullamento di reazione e tentativo",async()=>{
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard:build(slayer)}),
    token("t",{attitude:"enemy",inInitiative:true,initiativeCard:build(horizon)})]);
  sdk.player.getId=async()=>"gm";
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["t","r"],round:1,current:0}});
  const attempt=()=>placeClassFeatureVisual({sourceId:"t",featureId:horizon+"-colpo-distante",position:{x:200,y:0}});
  answers=[true,null];
  await assert.rejects(attempt(),/annullato/);
  assert.ok(!meta("t").pcAttackState?.monkTurn?.distantPending);
  answers=[true,false];
  const result=await attempt();
  assert.match(result.rangerReport,/fallito/);
  assert.equal(items.find(i=>i.id==="t").position.x,0);
  assert.ok(meta("t").pcAttackState.monkTurn.distantPending);
  assert.equal(meta("r").classFeatureState.resources[slayer+"-nemesi-degli-incantatori-usi"].current,0);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(!meta("t").pcAttackState?.monkTurn?.distantPending);
  assert.ok(!meta("r").conditions?.instances?.some(c=>c.condition==="Reazione usata"));
});
test("MG5k · Nemesi annulla l'intero scambio, Annulla ripristina azione, uso e reazione",async()=>{
  const {useWizardTransposition}=await import("../src/classFeatureRuntime.js");
  const jump="mago-scuola-di-evocazione-trasposizione-benevola";
  const initiativeCard={characterBuild:[{classId:"mago",level:6,subclassId:"mago-scuola-di-evocazione"}]};
  await reset([token("m",{attitude:"enemy",inInitiative:true,initiativeCard}),
    {...token("r",{attitude:"pc",inInitiative:true,initiativeCard:build(slayer)}),position:{x:100,y:0}},
    {...token("a",{attitude:"enemy",inInitiative:true}),position:{x:200,y:0}}]);
  sdk.player.getId=async()=>"gm";
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["m","r","a"],round:1,current:0}});
  answers=[true,true,false];
  const result=await useWizardTransposition({sourceId:"m",position:{x:200,y:0}});
  assert.match(result.rangerReport,/fallito/);
  assert.deepEqual(items.map(i=>i.position.x),[0,100,200]);
  assert.equal(meta("m").pcAttackState.monkTurn.actionFeature,jump);
  assert.equal(meta("m").classFeatureState.resources[jump+"-usi"].current,0);
  assert.equal(meta("r").classFeatureState.resources[slayer+"-nemesi-degli-incantatori-usi"].current,0);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(!meta("m").pcAttackState?.monkTurn?.actionFeature);
  assert.equal(meta("m").classFeatureState?.resources?.[jump+"-usi"]?.current ?? 1,1);
  assert.equal(meta("r").classFeatureState?.resources?.[slayer+"-nemesi-degli-incantatori-usi"]?.current ?? 1,1);
  assert.ok(!meta("r").conditions?.instances?.some(c=>c.condition==="Reazione usata"));
});
