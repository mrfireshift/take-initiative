import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";

const { speciesSpellActionId, speciesSpellCast, planSpeciesSpellCost, speciesSpellOpenRequest }=await import("../src/speciesInnateSpellCore.js");
const { runEffectsMutation, requireAppliedEffectsMutation }=await import("../src/effectsMutations.js");
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const path="barbaro-cammino-del-guardiano-ancestrale", consult=path+"-consultare-gli-spiriti", pool=consult+"-usi";
const card=level=>({characterBuild:[{classId:"barbaro",level,subclassId:path},{classId:"mago",level:3}],
  abilityModifiers:{wis:1,int:4},spellbook:{spellIds:["augury","clairvoyance"]}});
const cast=(spellId,profile=card(10),resources={})=>speciesSpellCast({actionId:speciesSpellActionId(consult),spellId,card:profile,resources});
const cost=(c,resources={})=>planSpeciesSpellCost({cast:c,sourceId:"b",card:card(10),resources});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("BA7a1 · Consultare gli Spiriti dà solo due magie su Saggezza dal 10° e può essere disabilitato",()=>{
  assert.equal(cast("augury",card(9)),null);
  assert.equal(cast("clairvoyance",{...card(10),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
  assert.equal(cast("darkvision"),null);
  for(const [id,level] of [["augury",2],["clairvoyance",3]]){
    const c=cast(id);
    assert.equal(c.ability,"wis");
    assert.equal(c.slotLevel,level);
    assert.equal(c.uses.pool.id,pool);
    assert.equal(c.uses.maximum,1);
    const req=speciesSpellOpenRequest(c.feature,"b",card(10));
    assert.deepEqual([req.spellId,req.slotSource,req.targetIds],[id,"none",["b"]]);
    assert.ok(cost(c,{[pool]:{current:0,maximum:1}}).exhausted);
  }
});

test("BA7a1 · Presagio e Chiaroveggenza condividono un uso, Annulla e recupero senza toccare il libro del Mago",async()=>{
  for (const rest of [runtime.shortRestClassFeatureResources,runtime.resetClassFeatureResources]) {
    await reset([token("b",{initiativeCard:card(10),attitude:"pc",hp:42,hpMax:55})]);
    const resources=()=>meta("b").classFeatureState?.resources;
    const use=async id=>{
      const charge=cost(cast(id,card(10),resources()),resources());
      assert.equal(charge.slotOperation,undefined);
      assert.equal(charge.operation.requireAvailable,true);
      requireAppliedEffectsMutation(await runEffectsMutation([charge.operation],{kind:"class-feature",label:consult,targetIds:["b"]}));
    };
    await use("augury");
    assert.equal(resources()[pool].current,0);
    assert.ok(cost(cast("clairvoyance",card(10),resources()),resources()).exhausted);
    await undo();
    assert.equal(resources()?.[pool],undefined);
    await use("clairvoyance");
    await rest("b");
    assert.equal(resources()?.[pool]?.current??1,1);
    assert.deepEqual(meta("b").initiativeCard.spellbook.spellIds,["augury","clairvoyance"]);
  }
});
