import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {spendPowerSurge}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const id="mago-magia-della-guerra-impulso-di-potere",pool=id+"-usi";
const turn={order:["t","m"],current:0,round:2};
const setup=async(current=2,level=13,defenses={})=>{
  const characterBuild=[{classId:"mago",subclassId:"mago-magia-della-guerra",level},{classId:"guerriero",level:5}];
  await reset([token("m",{hp:20,hpMax:20,attitude:"pc",inInitiative:true,
    pcAttackState:{version:1,riderUses:[{turnKey:"2:0:t",riderId:"other"}]},
    classFeatureState:{resources:current===null?{}:{[pool]:{current,maximum:4}}},
    initiativeCard:{characterBuild,abilityModifiers:{int:4}}}),
    token("t",{hp:20,hpMax:20,tempHp:1,attitude:"enemy",initiativeCard:{damageDefenses:defenses}})]);
  sdk.player.getRole=async()=>"GM";
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
};
const use=(params={})=>spendPowerSurge({sourceId:"m",targetIds:["t"],...params});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const current=()=>meta("m").classFeatureState.resources[pool]?.current??1;
const feature=getClassFeatureDefinition(id);
const view=()=>pcAttackFeatureForm(feature,{},{item:items[0],turnState:turn,card:meta("m").initiativeCard});
test("T07 · l’impulso diretto si libera anche sull’immune, l’eco richiede danno",async()=>{
  await setup(2,13,{immunities:["force"]});
  const events=[];
  const stop=sdk.broadcast.onMessage(ID+"/embers-matched-visual",({data})=>data.spellId && events.push(data));
  try {
    await use();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(meta("t").hp,20);
    assert.deepEqual(events.map(event=>event.layers.map(layer=>layer.effect.asset)),[["/vfx/f-wizard-rilascio-A.webm"]]);
  } finally { stop(); }
});

test("MG8f · Attacchi, un bersaglio anche fuori turno, danni e risorsa in un solo Annulla",async()=>{
  await setup();
  const form=view();
  assert.equal(form.label,"Usa impulso");
  const request=pcAttackFeatureRequest(feature,form,{},{sourceId:"m",targetIds:["t"]});
  assert.equal(request.fn,"spendPowerSurge");
  await spendPowerSurge(request.params);
  assert.equal(meta("t").hp,15);
  assert.equal(current(),1);
  assert.equal(view().kind,"reference");
  assert.deepEqual(meta("m").pcAttackState.riderUses.map(r=>r.riderId),["other",id]);
  await assert.rejects(use(),/Impulso/);
  assert.equal((await history.getHistoryEntries()).length,1);
  await undo();
  assert.equal(meta("t").hp,20);
  assert.equal(meta("t").tempHp,1);
  assert.equal(current(),2);
  assert.equal(view().label,"Usa impulso");
});
test("MG8f · soglia, riserva, un solo bersaglio e rifiuto della scelta se cambia turno",async()=>{
  await setup(1,5);
  await assert.rejects(use(),/Impulso/);
  await setup(0);
  await assert.rejects(use(),/Impulso/);
  assert.equal(view().kind,"reference");
  await setup(null);
  await assert.rejects(use({targetIds:["m","t"]}),/bersaglio/);
  await assert.rejects(use({expectedTurn:"old"}),/Turno/);
  await use();
  assert.equal(current(),0);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(use(),/Impulso/);
});
test("MG8f · resistenza, immunità, un nuovo turno e Annulla",async()=>{
  await setup(2,13,{resistances:["force"]});
  await use();
  assert.equal(meta("t").hp,18);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await use();
  assert.equal(current(),0);
  assert.equal(meta("t").hp,15);
  await setup(2,13,{immunities:["force"]});
  await use();
  assert.equal(meta("t").hp,20);
  assert.equal(meta("t").tempHp,1);
  assert.equal(current(),1);
  await undo();
  assert.equal(current(),2);
});
test("MG8f · l’Interdizione assorbe prima delle difese personali",async()=>{
  await setup(2,13,{resistances:["force"]});
  const target=meta("t"),ward="mago-interdizione-arcana-pf";
  target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
  target.classFeatureState={resources:{[ward]:{current:2,maximum:22}}};
  await use();
  assert.equal(meta("t").hp,19);
  assert.equal(meta("t").classFeatureState.resources[ward].current,0);
  await undo();
  assert.equal(meta("t").classFeatureState.resources[ward].current,2);
  assert.equal(current(),2);
});
