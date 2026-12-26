import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { pcAttackFeatureForm, pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);

test("B3 · tre fallimenti o nessuno, un solo uso e un solo Annulla",async()=>{
  const feature=getClassFeatureDefinition("chierico-incanalare-divinita-scacciare-non-morti");
  const pool="chierico-incanalare-divinita-usi";
  const card={characterBuild:[{classId:"chierico",level:3}],abilityModifiers:{wis:3}};
  const ids=["a","b","c"];
  await reset([token("pg",{hp:24,hpMax:24,initiativeCard:card,inInitiative:true}),
    ...ids.map(id=>token(id,{hp:10,hpMax:10,creatureType:"undead",inInitiative:true}))]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{order:["pg",...ids],current:0,round:1}});
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async()=>null;
  const uses=()=>meta("pg").classFeatureState?.resources?.[pool]?.current ?? 1;
  const marked=()=>ids.filter(id=>meta(id).conditions?.instances?.some(c=>c.effectId===feature.id && c.active!==false));
  const baseline=(await history.getHistoryEntries()).length;
  async function run(mode,targetIds){
    const values={mode};
    const form=pcAttackFeatureForm(feature,{},{card,values});
    const request=pcAttackFeatureRequest(feature,form,values,{sourceId:"pg",targetIds});
    if(request.error) throw new Error(request.error);
    return runtime[request.fn](request.params);
  }
  await assert.rejects(run("failed-targets",[]),/Seleziona/);
  await assert.rejects(run("failed-targets",["a","sparito"]),/bersaglio/);
  assert.equal(uses(),1);
  assert.deepEqual(marked(),[]);
  for(const mode of ["failed-targets","no-targets"]){
    await run(mode,ids);
    assert.equal(uses(),0);
    assert.deepEqual(marked(),mode==="failed-targets"?ids:[]);
    const rows=await history.getHistoryEntries();
    assert.equal(rows.length,baseline+1);
    await history.undoHistoryThrough(rows.at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(uses(),1);
    assert.deepEqual(marked(),[]);
  }
});
