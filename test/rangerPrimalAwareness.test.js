import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,history,apply } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { speciesSpellCast, speciesSpellOpenRequest, planSpeciesSpellCost } from "../src/speciesInnateSpellCore.js";
import { subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
import { rangerSpellStatus } from "../src/rangerSpells.js";
const runtime=await import("../src/classFeatureRuntime.js");
const original="ranger-consapevolezza-primordiale",primal="ranger-primal-awareness";
const spells=["speak-with-animals","phb2014-percezione-delle-bestie","speak-with-plants","locate-creature","commune-with-nature"];
const levels=[3,5,9,13,17];
const profile=(level,ids=[primal,original,"ranger-incantesimi"])=>({characterBuild:[{classId:"ranger",level}],
  enabledClassFeatureIds:ids,classFeaturesConfigured:true,abilityModifiers:{wis:3},spellbook:{spellIds:[...spells,"alarm"]}});
test.after(cleanup);
test("R9d · Consapevolezza Primeva sostituisce la versione PHB, rispetta le soglie e non occupa gli incantesimi appresi",()=>{
  for(let level=1;level<=20;level++) {
    const card=profile(level),list=getEnabledClassFeatures(card);
    assert.ok(!list.some(f=>f.id===original));
    assert.deepEqual(subclassGrantedSpells(card).map(row=>row.spellId),spells.filter((s,i)=>level>=levels[i]));
    if (level>=17) assert.equal(rangerSpellStatus(card).count,1);
    const ordinary={...card,classFeaturesConfigured:false};
    assert.equal(getEnabledClassFeatures(ordinary).some(f=>f.id===original),level>=3);
    assert.deepEqual(subclassGrantedSpells(ordinary),[]);
  }
});

test("R9d · cinque usi indipendenti, nessuno slot, scelta ricontrollata, riposo lungo e Annulla",async()=>{
  const card=profile(17);
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard:card})]);
  const features=getEnabledClassFeatures(card);
  const uses=()=>meta("r").classFeatureState?.resources || {};
  for(const [i,spellId] of spells.entries()) {
    const f=features.find(f=>f.innateSpell?.spellId===spellId);
    assert.ok(f,spellId);
    const req=speciesSpellOpenRequest(f,"r",card);
    assert.equal(req.slotSource,"none");
    const cast=speciesSpellCast({actionId:req.quickActionId,spellId,card,resources:uses()});
    assert.equal(cast.ability,"wis");
    assert.equal(cast.slotLevel,i+1);
    const plan=(current=card)=>planSpeciesSpellCost({cast,sourceId:"r",card:current,resources:uses()});
    assert.equal(plan(profile(17,[original])).exhausted,true);
    const cost=plan();
    assert.equal(cost.operation.requireAvailable,true);
    assert.ok(!cost.slotOperation);
    assert.equal(cost.operation.adjustment.delta,-1);
    await apply([cost.operation]);
    assert.equal(uses()[cost.operation.pool.id].current,0);
    assert.equal(plan().exhausted,true);
  }
  assert.equal(Object.values(uses()).filter(r=>r.current===0).length,5);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(Object.values(uses()).filter(r=>r.current===0).length,4);
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(Object.values(uses()).filter(r=>r.current===0).length,4);
  await runtime.takeGroupRest({sourceIds:["r"],longRest:true});
  for (const f of features.filter(f=>f.innateSpell)) assert.equal(uses()[f.id+"-usi"]?.current ?? 1,1);
});
