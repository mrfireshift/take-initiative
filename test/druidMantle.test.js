import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature,deactivateClassFeature,changeConstellation}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="druido-circolo-delle-stelle-forma-siderale";
const active=()=>meta("d").classFeatureState?.instances?.filter(i=>i.featureId===id)||[];
const cast=choiceId=>activateClassFeature({sourceId:"d",featureId:id,choiceId});
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current}});
async function setup(level=5) {
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-delle-stelle"},...(level<20?[{classId:"mago",level:20-level}]:[])];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,speed:9,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"ally",hp:10,hpMax:14})]);
  await turn();
  items[0].position={x:0,y:0};items[1].position={x:100,y:0};
}

const {damageDefensesForItem}=await import("../src/damageDefensesCore.js");
const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const mantle="druido-circolo-delle-stelle-manto-di-stelle";
const defenses=()=>damageDefensesForItem(items[0],ID+"/meta").resistances;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
test("DR8i · forma e resistenze dal 14° in una sola registrazione, anche al 20°",async()=>{
  for (const level of [13,14,20]) {
    await setup(level);
    assert.deepEqual(defenses(),[]);
    await cast("drago");
    assert.equal((await history.getHistoryEntries()).length,1);
    assert.equal(meta("d").conditions.instances.filter(c=>c.effectId===mantle).length,0);
    assert.deepEqual(defenses().sort(),level<14?[]:["bludgeoning","piercing","slashing"]);
    await undo();
    assert.equal(active().length,0);
    assert.deepEqual(defenses(),[]);
    assert.equal(meta("d").classFeatureState?.resources?.["druido-forma-selvatica-usi"]?.current??2,2);
  }
});
test("DR8i · Manto non si attiva separatamente, segue il cambio di costellazione e il congedo",async()=>{
  await setup(14);
  await assert.rejects(activateClassFeature({sourceId:"d",featureId:mantle}),/Forma Siderale/);
  await cast("calice");
  const form=active()[0];
  await turn(2);
  await changeConstellation("d",form.instanceId,"arciere","2:0:d");
  assert.ok(defenses().includes("piercing"));
  await deactivateClassFeature("d",form.instanceId);
  assert.deepEqual(defenses(),[]);
  await undo();
  assert.ok(defenses().includes("slashing"));
});
test("DR8i · taglienti magici ridotti una sola volta, radiosi intatti in anteprima e alla conferma",async()=>{
  await setup(14);
  await cast("arciere");
  await turn(1,1);
  const action={id:"blade",label:"Spada",kind:"attack",range:"melee",magical:true,
    components:[{type:"slashing",formula:"1d8+3"},{type:"radiant",formula:"2d8"}]};
  const payload={action,sourceItem:items[1],targetItem:items[0],outcome:"hit",turnState:{round:1,current:1,order:["d","b"]}};
  const preview=pcAttackPreview({...payload,amounts:{c1:"11",c2:"7"}});
  assert.equal(preview.total,12);
  const plan=buildPcAttackMutation({...payload,componentAmounts:{c1:11,c2:7},attackInstanceId:"attack"});
  assert.equal(plan.change.afterHP,16);
});
