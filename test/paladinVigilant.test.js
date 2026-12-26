import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {VIGILANT} from "../src/paladinWatchers.js";
const {activateClassFeature,vigilantRebuke}=await import("../src/classFeatureRuntime.js");
const {creatureCanReact}=await import("../src/reactionCandidatesCore.js");
test.after(cleanup);
const setup=async({level=15,cha=3,defense="",tempHp=0,disabled=false,current=1}={})=>{
  const initiativeCard={characterBuild:[{classId:"paladino",subclassId:"paladino-giuramento-delle-sentinelle",level}],
    abilityModifiers:{cha},classFeaturesConfigured:disabled,enabledClassFeatureIds:[]};
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard}),
    {...token("caster",{tempHp,inInitiative:true,initiativeCard:{damageDefenses:{[defense]:["force"]}}}),position:{x:2400,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["p","caster"],current,round:2}});
};
const use=roll=>vigilantRebuke("p","caster",roll);

test("P9f · la console porta alla reazione specifica senza spendere né applicare danni",async()=>{
  await setup();
  const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const form=pcAttackFeatureForm(getClassFeatureDefinition(VIGILANT),{},{item:items[0],card:meta("p").initiativeCard});
  assert.equal(form.kind,"sheet");
  assert.equal(form.configureFeatureId,VIGILANT);
  assert.match(form.note,/2d8/);
  assert.ok(creatureCanReact(items[0]));
  assert.equal(meta("caster").hp,300);
});

test("P9f · il limite di 9 m riguarda il beneficiario, non chi ha imposto il TS. PF temporanei e reazione si annullano insieme",async()=>{
  await setup({tempHp:3,defense:"resistances"});
  await use(10);
  assert.equal(meta("caster").hp,297);
  assert.equal(meta("caster").tempHp??0,0);
  assert.ok(!creatureCanReact(items[0]));
  await assert.rejects(use(8),/reazione/);
  assert.equal(meta("caster").hp,297);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("caster").hp,300);
  assert.equal(meta("caster").tempHp,3);
  assert.ok(creatureCanReact(items[0]));
});

test("P9f · immunità e modificatore negativo, la reazione resta spesa anche a zero danni",async()=>{
  for (const options of [{defense:"immunities"},{cha:-3}]) {
    await setup(options);
    await use(2);
    assert.equal(meta("caster").hp,300);
    assert.ok(!creatureCanReact(items[0]));
  }
  await setup({defense:"vulnerabilities"});
  await use(16);
  assert.equal(meta("caster").hp,262);
});

test("P9f · livello, opzione disabilitata, capacità di reagire, dadi e bersaglio prima della spesa",async()=>{
  for (const options of [{level:14},{disabled:true},{cha:null}]) {
    await setup(options);
    await assert.rejects(use(7),/disponibile|Carisma/);
    assert.ok(creatureCanReact(items[0]));
  }
  await setup();
  for(const roll of [0,1,2.5,17,NaN]) await assert.rejects(use(roll),/due d8/);
  await assert.rejects(vigilantRebuke("p","missing",5),/Seleziona/);
  await assert.rejects(activateClassFeature({sourceId:"p",featureId:VIGILANT}),/scheda/);
  assert.ok(creatureCanReact(items[0]));
  meta("p").conditions={instances:[{id:"s",condition:"Stordito",active:true}]};
  await assert.rejects(use(7),/reazione/);
  assert.equal(meta("caster").hp,300);
});
