import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {resolveDeflectingShroud,activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const id="mago-magia-della-guerra-sudario-di-deviazione";
const featureId="mago-magia-della-guerra-deviazione-arcana";
const turn={order:["a","m"],current:0,round:2};
const setup=async(level=15)=>{
  const characterBuild=[{classId:"mago",subclassId:"mago-magia-della-guerra",level},{classId:"guerriero",level:5}];
  const target=(id,x,defenses={})=>({...token(id,{hp:20,hpMax:20,tempHp:1,attitude:"enemy",initiativeCard:{damageDefenses:defenses}}),position:{x,y:0}});
  await reset([token("m",{hp:20,hpMax:20,attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    target("a",100,{resistances:["force"]}),target("b",1200,{vulnerabilities:["force"]}),
    target("c",-100,{immunities:["force"]}),target("d",300),target("e",1500)]);
  sdk.player.getRole=async()=>"GM";
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
};
const deviate=()=>activateClassFeature({featureId,sourceId:"m"});
const fire=(targetIds=["a","b","c"])=>resolveDeflectingShroud({sourceId:"m",targetIds});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("T08 · tre globi, due impatti. L’immunità al centro non anticipa il terzo impatto",async()=>{
  await setup();
  const events=[];
  const stop=sdk.broadcast.onMessage(ID+"/embers-matched-visual",({data})=>data.spellId && events.push(data));
  try {
    await deviate();
    await fire(["a","c","b"]);
    await assert.rejects(fire(),/Deviazione/);
    await undo();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(events.map(event=>event.spellId),[featureId,id]);
    assert.deepEqual(events[1].layers.map(layer=>[layer.effect.asset,layer.targetId,Math.round(layer.delay*30/1000)]),[
      ["/vfx/f-wizard-globo-A.webm","a",8],["/vfx/f-wizard-globo-A.webm","c",10],["/vfx/f-wizard-globo-A.webm","b",12],
      ["/vfx/f-wizard-impatto-A.webm","a",20],["/vfx/f-wizard-impatto-A.webm","b",24],
    ]);
  } finally { stop(); }
});

test("MG8c · al massimo tre creature, solo alla deviazione. Forza, difese e Annulla separato dalla reazione",async()=>{
  await setup();
  await assert.rejects(fire(),/Deviazione/);
  await deviate();
  await assert.rejects(fire(["a","b","c","d"]),/tre|3/);
  await assert.rejects(fire(["a","e"]),/18/);
  assert.equal(meta("a").hp,20);
  await fire();
  assert.equal(meta("a").hp,18);
  assert.equal(meta("b").hp,7);
  assert.equal(meta("c").hp,20);
  assert.equal(meta("c").tempHp,1);
  await assert.rejects(fire(["d"]),/Deviazione/);
  await undo();
  assert.equal(meta("b").hp,20);
  assert.equal(meta("a").tempHp,1);
  assert.ok(meta("m").conditions.instances.some(i=>i.effectId===featureId));
  await fire(["d"]);
  assert.equal(meta("d").hp,14);
});

test("MG8c · livello da Mago, turno della reazione, immunità e bersagli duplicati",async()=>{
  await setup(13);
  await deviate();
  await assert.rejects(fire(),/Deviazione/);
  await setup(14);
  await deviate();
  await fire(["c"]);
  await assert.rejects(fire(["a"]),/Deviazione/);
  await undo();
  await fire(["a","a"]);
  assert.equal(meta("a").hp,18);
  await undo();
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(fire(),/Deviazione/);
});

test("MG8c · l’Interdizione assorbe prima della resistenza, Annulla ripristina la riserva",async()=>{
  await setup(14);
  const target=meta("a"),ward="mago-interdizione-arcana-pf";
  target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
  target.classFeatureState={version:1,resources:{[ward]:{current:3}}};
  await deviate();
  await fire(["a"]);
  assert.equal(meta("a").hp,19);
  assert.equal(meta("a").classFeatureState.resources[ward].current,0);
  await undo();
  assert.equal(meta("a").classFeatureState.resources[ward].current,3);
  assert.equal(meta("a").hp,20);
});

test("MG8c · Attacchi mostra il comando solo per la deviazione corrente e rifiuta una scelta scaduta",async()=>{
  await setup();
  const ability=getClassFeatureDefinition(id);
  const form=()=>pcAttackFeatureForm(ability,{},{item:items[0],turnState:turn,card:meta("m").initiativeCard});
  assert.equal(form().kind,"reference");
  await deviate();
  assert.equal(form().label,"Applica danni");
  const request=pcAttackFeatureRequest(ability,form(),{},{sourceId:"m",targetIds:["a"]});
  assert.equal(request.fn,"resolveDeflectingShroud");
  await assert.rejects(resolveDeflectingShroud({...request.params,expectedTrigger:"old"}),/Deviazione/);
  await resolveDeflectingShroud(request.params);
  assert.equal(form().kind,"reference");
});
