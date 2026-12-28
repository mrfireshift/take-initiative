import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
const { applyMonkDiscipline, activateClassFeature } = await import("../src/classFeatureRuntime.js");
const { buildPcAttackMutation, pcAttackPreview } = await import("../src/pcAttackCore.js");
test.after(cleanup);
const path="monaco-via-dei-quattro-elementi", group=path+"-discipline-elementali";
const whip=group+"-frusta-d-acqua", fist=group+"-pugno-dell-aria-inviolabile", fangs=group+"-zanne-del-serpente-di-fuoco";
const hand={kind:"attack",id:"x",label:"Pugno",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1d6+3"}]};
const turn={order:["m","t"],current:0,round:2};
const card={characterBuild:[{classId:"monaco",level:11,subclassId:path}],
  abilityModifiers:{dex:3,wis:3},quickActions:[hand],classFeaturesConfigured:true,
  enabledClassFeatureIds:[group,whip,fist,fangs,"monaco-ki","monaco-arti-marziali"]};
async function scene(x=400) {
  await reset([token("m",{initiativeCard:card,attitude:"pc",hp:8,hpMax:30}),
    token("t",{hp:42,hpMax:42,attitude:"enemy"})]);
  items[0].position={x:0,y:0};
  items[1].position={x,y:0};
  sdk.player.getSelection=async()=>["t"];
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const use=(featureId,extra={})=>applyMonkDiscipline({featureId,sourceId:"m",outcome:"failed",roll:19,ki:3,...extra});
const balance=()=>meta("m").classFeatureState?.resources?.["monaco-punti-ki"]?.current;
const prone=()=>!!meta("t").conditions?.instances?.some(c=>c.condition==="Prono");
test("M7 · Frusta tira o sbilancia, Annulla ripristina posizione, PF e ki",async t=>{
  await scene();
  const films=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId===whip) films.push(data.layers.map(l=>[l.effectId,l.flight.end.x]));
  }));
  await use(whip,{meters:3});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(films,[[["f-monk-frusta-A",400]]]);
  assert.deepEqual([balance(),items[1].position.x,meta("t").hp,prone()],[8,200,23,false]);
  const channel="com.thebigpicture.initiative/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>data.requestId
    && sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId}));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  off();
  assert.deepEqual([balance(),items[1].position.x,meta("t").hp],[undefined,400,42]);
  await use(whip,{prone:true});
  assert.ok(prone());
});
test("M7 · Pugno spinge e rende Prono, un successo dimezza prima della resistenza",async()=>{
  await scene();
  await use(fist,{meters:6,prone:true,ki:7});
  assert.deepEqual([balance(),items[1].position.x,meta("t").hp,prone()],[4,800,23,true]);
  await scene();
  meta("t").initiativeCard={damageDefenses:{resistances:["bludgeoning"]}};
  await use(fist,{outcome:"passed",meters:6,prone:true});
  assert.deepEqual([balance(),items[1].position.x,meta("t").hp,prone()],[8,400,38,false]);
});
test("M7 · niente addebiti per distanze, combinazioni, dadi e costi non validi",async()=>{
  await scene();
  for (const extra of [{meters:6,prone:true},{meters:7.5},{roll:42},{ki:1},{ki:12},{ki:2.5},{outcome:""}])
    await assert.rejects(use(whip,extra));
  assert.equal(balance(),undefined);
  await scene(900);
  await assert.rejects(use(fist),/9 m/);
  assert.equal(balance(),undefined);
});
test("M7 · un secondo comando non può pagare solo parte del ki richiesto",async()=>{
  await scene();
  const {planClassFeatureStateMutations}=await import("../src/classFeatureStateMutationCore.js");
  const {CLASS_FEATURE_RESOURCE_POOL_BY_ID}=await import("../src/classFeatureCatalog.js");
  meta("m").classFeatureState={version:1,resources:{"monaco-punti-ki":{current:2,maximum:11}},instances:[]};
  const planned=planClassFeatureStateMutations(items,[{type:"class-feature:adjust-resource",sourceId:"m",
    pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get("monaco-punti-ki"),characterBuild:card.characterBuild,
    adjustment:{delta:-3},requireAvailable:true}],{metadataKey:"com.thebigpicture.initiative/meta"});
  assert.equal(planned.status,"conflict");
  assert.equal(balance(),2);
});

test("M7 · Zanne sostituisce il tipo del pugno e spende un altro ki solo al colpo, mai con arma",async()=>{
  await scene();
  meta("t").initiativeCard={damageDefenses:{resistances:["fire"]}};
  const weapon={...hand,monkWeapon:"weapon"};
  const input={sourceItem:items[0],targetItem:items[1],outcome:"hit",turnState:turn,attackInstanceId:"fangs"};
  const preview=action=>pcAttackPreview({...input,action,amounts:{c1:10}}).total;
  assert.equal(preview(hand),10);
  await activateClassFeature({sourceId:"m",featureId:fangs,targetIds:["m"]});
  assert.equal(balance(),10);
  input.sourceItem=items[0];
  const {fireSnakeStrike}=await import("../src/pcAttackCore.js");
  assert.equal(fireSnakeStrike(hand,items[0],turn.round).reachFeet,15);
  assert.equal(preview(hand),5);
  assert.equal(preview(weapon),10);
  const attack=action=>buildPcAttackMutation({...input,action,componentAmounts:{c1:10},activations:[{id:fangs,type:"fire",amount:6}]});
  assert.throws(()=>attack(weapon),/senz/);
  const plan=attack(hand);
  assert.equal(plan.change.afterHP,34);
  assert.equal(plan.options.metadataPatches[0].fields.classFeatureState.value.resources["monaco-punti-ki"].current,9);
});

test("B5 · la selezione cambiata dopo la conferma non spende ki e non infligge danni",async()=>{
  await scene();
  const before=[balance(),meta("t").hp];
  await assert.rejects(use(whip,{targetId:"altro"}),/cambiata/);
  assert.deepEqual([balance(),meta("t").hp],before);
});
