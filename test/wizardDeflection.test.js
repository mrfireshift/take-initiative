import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {creatureCastableSpellIds}=await import("../src/attackReactionsCore.js");
test.after(cleanup);
const featureId="mago-magia-della-guerra-deviazione-arcana";
const request={sourceId:"m",featureId};
const setup=async()=>{
  const card={characterBuild:[{classId:"mago",subclassId:"mago-magia-della-guerra",level:10},{classId:"guerriero",level:6}],
    quickActions:["shield","counterspell","fire-bolt"].map(spellId=>({id:spellId,kind:"spell",spellId,label:spellId})),abilityModifiers:{int:4}};
  await reset([token("m",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["a","m"],current:0,round:2}});
};
const effects=()=>meta("m").conditions?.instances??[];
const deflection=()=>effects().find(e=>e.effectId===featureId);
const use=()=>useReactionFeature({...request,visualTargetIds:["a"]});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("T06 · il colpo guarda l’attaccante, il TS ignora la selezione e Annulla non ripete la luce",async()=>{
  await setup();
  items[1].position={x:0,y:150};
  sdk.player.getSelection=async()=>["a"];
  const events=[];
  const stop=sdk.broadcast.onMessage(ID+"/embers-matched-visual",({data})=>data.spellId && events.push(data));
  try {
    assert.ok((await useReactionFeature({...request,visualTargetIds:["m","a"]})).ok);
    assert.equal((await use()).ok,false);
    await undo();
    await activateClassFeature(request);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(events.map(event=>event.targetIds),[["m","a"],["m"]]);
    assert.deepEqual(events.map(event=>event.layers.map(layer=>layer.effect.asset)),[["/vfx/f-wizard-devia-A.webm"],["/vfx/f-wizard-devia-ts-A.webm"]]);
    assert.equal(events[0].layers[0].rotation,90);
  } finally { stop(); }
});

test("MG8b · l’avviso sul colpo applica anche la limitazione ai lanci. Annulla restituisce la reazione",async()=>{
  await setup();
  assert.ok(creatureCastableSpellIds(items[0]).has("shield"));
  const used=await use();
  assert.equal(used.ok,true,used.message);
  assert.equal(effects().filter(e=>e.condition==="Reazione usata").length,1);
  assert.equal(deflection()?.expiry?.anchor,"next-turn");
  assert.equal(deflection().expiry.mode,"turn-end");
  assert.equal(deflection().expiry.actorId,"m");
  assert.equal(creatureCastableSpellIds(items[0]).has("counterspell"),false);
  assert.equal(creatureCastableSpellIds(items[0]).has("fire-bolt"),true);
  assert.equal((await use()).ok,false);
  await undo();
  assert.equal(effects().length,0);
  assert.ok(creatureCastableSpellIds(items[0]).has("counterspell"));
});

test("MG8b · anche sul tiro salvezza al tavolo il comando richiede la reazione e lascia disponibili solo i trucchetti",async()=>{
  await setup();
  await assert.rejects(activateClassFeature({...request,spendReaction:false}),/reazione/i);
  await activateClassFeature(request);
  assert.equal(creatureCastableSpellIds(items[0]).has("shield"),false);
  assert.ok(creatureCastableSpellIds(items[0]).has("fire-bolt"));
  assert.equal((await use()).ok,false);
});

test("MG8b · il vincolo resta per il turno del Mago, poi scade. Nessun blocco per lanci già in corso",async()=>{
  await setup();
  const {spellCastingLimit}=await import("../src/spellCastingLimits.js");
  await activateClassFeature(request);
  const tick=async(phase,actorId,turnKey)=>{
    const type="effects:tick-boundaries";
    await apply([{type,targetIds:["m","a"],boundaries:[{actorId,phase,turnKey,round:2}]}],
      {kind:type,targetIds:["m","a"],commandId:"tick-"+actorId+"-"+phase});
  };
  await tick("end","a","2:0:a");
  await tick("start","m","2:1:m");
  assert.match(spellCastingLimit(meta("m"),"magic-missile"),/Deviazione Arcana/);
  assert.equal(spellCastingLimit(meta("m"),"fire-bolt"),"");
  assert.equal(spellCastingLimit(meta("m"),"magic-missile","existing"),"");
  await tick("end","m","2:1:m");
  assert.equal(spellCastingLimit(meta("m"),"magic-missile"),"");
  assert.ok(creatureCastableSpellIds(items[0]).has("shield"));
});

test("MG8b · l’avviso sul colpo tiene già conto di Magia Durevole e non altera la CA della scheda",async()=>{
  await setup();
  const {reactionPromptEffectText}=await import("../src/reactionPromptView.js");
  const target=structuredClone(items[0]);
  const m=target.metadata[ID+"/meta"];
  m.initiativeCard.armorClass=16;
  const prompt=()=>reactionPromptEffectText({reactionId:"arcane-deflection",reactorId:"m",short:"+2 CA"},[target]);
  assert.match(prompt(),/CA 16 → 18/);
  m[ID+"/concentration"]={fly:{spellId:"fly",instanceId:"spell"}};
  assert.match(prompt(),/CA 18 → 20/);
  assert.equal(m.initiativeCard.armorClass,16);
});
