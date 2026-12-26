import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {PERFORMANCE,performanceNote} from "../src/bardSongs.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {pcAttackLinkEnds,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","a","c"],current:0,round:2};
const setup=async(cha=2)=>{
  const card={characterBuild:[{classId:"bardo",subclassId:"bardo-collegio-dell-incanto",level:3}],abilityModifiers:{cha}};
  await reset([token("b",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a",{creatureType:"umanoide",inInitiative:true}),token("c",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  return card;
};
const use=(targetIds,mode="failed-targets")=>activateClassFeature({sourceId:"b",featureId:PERFORMANCE,targetIds,mode});
const charm=id=>meta(id).conditions?.instances?.find(i=>i.effectId===PERFORMANCE);
const spent=()=>meta("b").classFeatureState?.resources?.[PERFORMANCE+"-usi"]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("BD5b · dopo il minuto, anche senza fallimenti un uso, nessun effetto. La console distingue l’esito",async()=>{
  const card=await setup();
  assert.match(performanceNote(card),/CD 12/);
  const feature=getClassFeatureDefinition(PERFORMANCE);
  const form=pcAttackFeatureForm(feature,{},{card,values:{mode:"no-targets"}});
  assert.equal(form.selectionTargets,false);
  const req=pcAttackFeatureRequest(feature,form,{mode:"no-targets"},{sourceId:"b"});
  await activateClassFeature(req.params);
  assert.equal(spent(),0);
  assert.ok(!charm("b") && !meta("b").classFeatureState.instances.length);
  await undo();
  assert.equal(spent()??1,1);
});

test("BD5b · Esibizione si recupera anche al riposo breve dal terzo livello",async()=>{
  await setup();
  await use([],"no-targets");
  assert.equal(spent(),0);
  await shortRestClassFeatureResources("b");
  assert.equal(spent(),1);
  await use([],"no-targets");
  assert.equal(spent(),0);
  await resetClassFeatureResources("b",{longRest:true});
  assert.equal(spent(),1);
});

test("BD5b · umanoidi, limiti, vista, udito, immunità, dati mancanti e distanza",async()=>{
  await setup(0);
  await assert.rejects(use(["a","c"]),/Carisma/);
  meta("a").creatureType="undead";
  await assert.rejects(use(["a"]),/umanoidi/);
  for (const condition of ["Assordato","Accecato"]) {
    meta("c").conditions={version:2,instances:[{id:"old",condition,active:true}]};
    await assert.rejects(use(["c"]),/visto e sentito/);
  }
  meta("c").conditions={};
  meta("c").initiativeCard={monster:{conditionImmunities:["Affascinato"]}};
  await assert.rejects(use(["c"]),/immune/);
  meta("c").initiativeCard={};
  items[2].position.x=2600;
  await assert.rejects(use(["c"]));
  assert.equal(spent()??1,1);
  items[2].position.x=0;
  await use(["c"]);
  assert.ok(charm("c"));
});

test("BD5b · effetti distinti. Un attacco del Bardo anche mancato interrompe solo quello sul bersaglio",async()=>{
  await setup();
  await use(["a","c"]);
  assert.equal(spent(),0);
  assert.ok(charm("a") && charm("c"));
  const ended=(sourceItem,attackRoll)=>pcAttackLinkEnds({sourceItem,targetItem:items[1],attackRoll}).some(p=>p.featureId===PERFORMANCE);
  assert.equal(ended(items[2],true),false);
  assert.equal(ended(items[0],false),false);
  assert.equal(ended(items[0],true),true);
  const action={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
  const plan=buildPcAttackMutation({action,sourceItem:items[0],targetItem:items[1],turnState:turn,outcome:"miss",attackInstanceId:"blade"});
  requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
  assert.ok(!charm("a") && charm("c"));
  await undo();
  assert.ok(charm("a") && charm("c"));
  requireAppliedEffectsMutation(await apply([damage("c",1)]));
  assert.ok(charm("a") && !charm("c"));
});
