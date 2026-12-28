import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {AWAKENED_BOOK,MANIFEST_MIND,ONE_WORD,SCRIVENER,mindPool,liveMind} from "../src/wizardScribe.js";
const {activateClassFeature,deactivateClassFeature,shortRestClassFeatureResources,takeGroupRest,resetClassFeatureResources,placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition,getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {activeMatchedVisualLifecycles}=await import("../src/embersVisualRehydrationCore.js");
const {itemMetadata}=await import("../src/platform/vtt/recipientFilters.js");
test.after(cleanup);
const turn=(current=0,round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["m","a"],round,current}});
const setup=async(level=14)=>{
  const characterBuild=[{classId:"mago",subclassId:"mago-ordine-degli-scribi",level},{classId:"guerriero",level:3}];
  await reset([token("m",{attitude:"pc",hp:16,hpMax:20,inInitiative:true,initiativeCard:{characterBuild}}),
    token("a",{attitude:"ally",hp:12,hpMax:12})]);
  sdk.player.getRole=async()=>"GM";
  await turn();
};
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const use=(featureId,params={})=>activateClassFeature({sourceId:"m",featureId,...params});
const manifest=(mindPayment=mindPool.id)=>use(MANIFEST_MIND,{mode:"manifest",mindPayment});
const state=()=>meta("m").classFeatureState;
const remaining=(id)=>state()?.resources?.[id]?.current;
const form=(id,round=1)=>pcAttackFeatureForm(getClassFeatureDefinition(id),{},{
  item:items.find(i=>i.id==="m"),card:meta("m").initiativeCard,turnState:{round,current:0,order:["m","a"]}});

test("MG9a · il rituale rapido e la pergamena durano fino al riposo lungo",async()=>{
  await setup();
  assert.equal(form(AWAKENED_BOOK).label,"Abbrevia rituale");
  await use(AWAKENED_BOOK);
  await use(SCRIVENER);
  await shortRestClassFeatureResources("m");
  for (const id of [AWAKENED_BOOK,SCRIVENER]) {
    assert.equal(remaining(id+"-usi"),0);
    assert.equal(form(id).label,"");
    await assert.rejects(use(id));
  }
  await resetClassFeatureResources("m",{longRest:true});
  for (const id of [AWAKENED_BOOK,SCRIVENER]) assert.equal(remaining(id+"-usi"),1);
});

test("MG9a · manifestazione, bonus, lanci per competenza e secondo richiamo con slot",async()=>{
  await setup();
  const offer=form(MANIFEST_MIND);
  assert.equal(offer.label,"Manifesta");
  assert.equal(offer.fields.length,0);
  const request=pcAttackFeatureRequest(getClassFeatureDefinition(MANIFEST_MIND),offer,{},{sourceId:"m"});
  await activateClassFeature(request.params);
  assert.equal(meta("m").pcAttackState.monkTurn.bonus,"manifestMind");
  assert.ok(liveMind(state()));
  assert.equal(remaining(mindPool.id),0);
  assert.equal(form(MANIFEST_MIND).label,"Registra lancio");
  await use(MANIFEST_MIND);
  assert.equal(remaining(MANIFEST_MIND+"-usi"),5);
  await turn(1);
  await assert.rejects(use(MANIFEST_MIND),/turno/);
  await turn(0,2);
  await deactivateClassFeature("m",liveMind(state()).instanceId,{voluntary:true});
  assert.equal(form(MANIFEST_MIND,2).label,"");
  await turn(0,3);
  assert.ok(form(MANIFEST_MIND,3).fields[0].options.some(o=>o.value==="spell-slot-1"));
  await assert.rejects(manifest(),/slot/);
  await manifest("spell-slot-1");
  assert.equal(remaining("spell-slot-1"),3);
  assert.equal(remaining(MANIFEST_MIND+"-usi"),5);
  await undo();
  assert.equal(liveMind(state()),undefined);
  assert.equal(remaining("spell-slot-1")??4,4);
  await takeGroupRest({sourceIds:["m"],longRest:true});
  assert.equal(remaining(mindPool.id),1);
  assert.equal(remaining(MANIFEST_MIND+"-usi"),6);
});

test("MG9a · Comunione richiede la Mente, la congeda e non modifica i PF già registrati",async()=>{
  await setup();
  assert.equal(form(ONE_WORD).label,"");
  await assert.rejects(use(ONE_WORD),/Mente/);
  await manifest();
  await turn(1);
  await use(ONE_WORD);
  assert.equal(remaining(ONE_WORD+"-usi"),0);
  assert.equal(liveMind(state()),undefined);
  assert.equal(meta("m").hp,16);
  await undo();
  assert.ok(liveMind(state()));
  assert.equal(remaining(ONE_WORD+"-usi")??1,1);
});

test("Mente · congedo e sacrificio chiudono il punto, Annulla ripristina solo la collocazione",async()=>{
  for (const sacrifice of [false,true]) {
    await setup();
    sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
    const seen=[];
    const stop=sdk.broadcast.onMessage(ID+"/embers-matched-visual",({data})=>seen.push(data));
    try {
      await manifest();
      const place=x=>placeClassFeatureVisual({sourceId:"m",featureId:MANIFEST_MIND,position:{x,y:0}});
      await place(1200);
      await assert.rejects(place(2250),/9 m/);
      await place(1800);
      const loops=()=>activeMatchedVisualLifecycles(items,{isFeatureVisual:id=>id===MANIFEST_MIND});
      const viewer=()=>activeMatchedVisualLifecycles(items.map(t=>({...t,metadata:itemMetadata(t.metadata,{uid:"other"})})),{isFeatureVisual:id=>id===MANIFEST_MIND});
      assert.equal(loops().length,1);
      assert.equal(viewer().length,1);
      assert.equal(loops()[0].preview.destination.x,1800);
      const last=loops()[0].lifecycleId;
      await turn(sacrifice?1:0,2);
      seen.length=0;
      if (sacrifice) await use(ONE_WORD);
      else await deactivateClassFeature("m",liveMind(state()).instanceId,{voluntary:true});
      await new Promise(resolve=>setTimeout(resolve,30));
      assert.equal(loops().length,0);
      assert.equal(viewer().length,0);
      assert.deepEqual(seen.filter(e=>e.spellId===MANIFEST_MIND).map(e=>[e.lifecycleId,e.mode]),[[last,"end"]]);
      assert.equal(seen.filter(e=>e.spellId===ONE_WORD).length,sacrifice?1:0);
      await undo();
      assert.equal(loops().length,1);
      assert.equal(viewer().length,1);
      assert.equal(loops()[0].preview.destination.x,1800);
      assert.equal(seen.filter(e=>e.spellId).length,sacrifice?2:1);
    } finally { stop(); }
  }
});

test("MG9a · la progressione dipende dai livelli nella tradizione",()=>{
  for (const [level,count] of [[1,0],[2,2],[5,2],[6,3],[10,4],[14,5]]) {
    const features=getEnabledClassFeatures({characterBuild:[{classId:"mago",subclassId:"mago-ordine-degli-scribi",level}]});
    assert.equal(features.filter(f=>f.subclassId==="mago-ordine-degli-scribi").length,count);
  }
  const others=getEnabledClassFeatures({characterBuild:[{classId:"mago",subclassId:"mago-magia-della-guerra",level:20}]});
  assert.ok(!others.some(f=>f.subclassId==="mago-ordine-degli-scribi"));
});
