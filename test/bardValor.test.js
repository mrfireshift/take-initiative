import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {COMBAT_INSPIRATION} from "../src/bardSongs.js";
import {monkAttackLimit} from "../src/monkTurn.js";
const {activateClassFeature,spendBardicInspirationDie}=await import("../src/classFeatureRuntime.js");
const {creatureCanReact}=await import("../src/reactionCandidatesCore.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const id="bardo-ispirazione-bardica";
const build=(level=6,college="valore")=>[{classId:"bardo",subclassId:"bardo-collegio-del-"+college,level}];
const give=async (level=6)=>{
  const initiativeCard={characterBuild:build(level),abilityModifiers:{cha:3}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),token("a",{attitude:"pc",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["b","a"],current:0,round:2}});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  const result=await activateClassFeature({sourceId:"b",featureId:id,targetIds:["a"]});
  return result.instance.instanceId;
};
const uses=()=>meta("b").classFeatureState.resources[id+"-usi"].current;
const inspired=()=>meta("a").conditions?.instances?.some(c=>c.effectId===id) || false;
const armor=instance=>spendBardicInspirationDie("b",instance,{combatArmor:true});

test("BD4b · solo un uso del Bardo. La reazione per la CA spetta al destinatario, Annulla ripristina entrambi",async()=>{
  const instance=await give();
  assert.ok(inspired());
  assert.equal(uses(),2);
  await armor(instance);
  assert.equal(uses(),2);
  assert.ok(creatureCanReact(items[0]));
  assert.ok(!creatureCanReact(items[1]));
  assert.ok(!inspired());
  await assert.rejects(armor(instance));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(creatureCanReact(items[1]));
  assert.ok(inspired());
  assert.equal(uses(),2);
});

test("BD4b · nessuna spesa con reazione indisponibile o fuori collegio. Danni dell’arma senza reazione",async()=>{
  await assert.rejects(armor(await give(2)),/non disponibile/);
  const instance=await give();
  meta("a").conditions.instances.push({id:"stun",condition:"Stordito",active:true});
  await assert.rejects(armor(instance),/Reazione/);
  assert.ok(inspired());
  meta("a").conditions.instances.pop();
  await spendBardicInspirationDie("b",instance);
  assert.ok(creatureCanReact(items[1]));
  assert.ok(!inspired());
  assert.equal(uses(),2);
});

test("BD4b · niente secondo addebito in console. Attacco Extra dal sesto senza duplicazioni",()=>{
  const feature=getClassFeatureDefinition(COMBAT_INSPIRATION);
  assert.equal(pcAttackFeatureForm(feature).kind,"reference");
  for (const [level,fighter,expected] of [[5,0,1],[6,0,2],[6,5,2],[6,11,3]]) {
    const characterBuild=build(level);
    if(fighter)characterBuild.push({classId:"guerriero",level:fighter});
    assert.equal(monkAttackLimit({characterBuild}),expected);
  }
});
