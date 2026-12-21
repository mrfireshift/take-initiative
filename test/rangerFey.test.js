import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token,reset,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { expertiseView,proficientCheck } from "../src/classExpertise.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
const {pcAttackRiderOptions}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const subclassId="ranger-viandante-fatato";
const charm=subclassId+"-fascino-ultraterreno";
const card=(level=3,other={})=>sanitizeInitiativeCard({characterBuild:[{classId:"ranger",level,subclassId}],
  abilityModifiers:{wis:3,cha:1,dex:2},rangerTraining:{feySkill:"inganno"},...other});
const view=profile=>expertiseView(profile,getEnabledClassFeatures(profile));
const check=(profile,expert,ability="cha")=>proficientCheck(profile,view(profile),{roll:8,ability,expert});
test("R11a · Fascino Ultraterreno agisce sulle prove di Carisma con e senza competenza",()=>{
  for (const feySkill of ["inganno","intrattenere","persuasione"]) {
    const profile=card(3,{rangerTraining:{feySkill}});
    assert.equal(profile.rangerTraining.feySkill,feySkill);
    assert.equal(view(profile).choices.find(c=>c.id===feySkill).bonus,6);
    assert.equal(check(profile,feySkill).total,14);
    assert.equal(check(profile,"none").total,12);
    assert.equal(check(profile,"").total,14);
    assert.equal(check(profile,feySkill,"dex").total,12);
  }
  assert.equal(check(card(3,{abilityModifiers:{wis:-2,cha:1}}),"none").total,10);
  assert.equal(check(card(3,{abilityModifiers:{cha:1}}),"none"),null);
  for (const feySkill of ["intimidire","__proto__",["inganno"]])
    assert.ok(!card(3,{rangerTraining:{feySkill}}).rangerTraining?.feySkill);
});
test("R11a · Maestria sulla nuova competenza, nessun cumulo e scelte dormienti",()=>{
  const profile=card(4,{characterBuild:[...card(4).characterBuild,{classId:"ladro",level:1}],
    classExpertise:{ladro:["inganno","persuasione"]}});
  const skills=view(profile).choices.filter(c=>c.id==="inganno");
  assert.equal(skills.length,1);
  assert.equal(skills[0].bonus,10);
  assert.equal(check(profile,"inganno").total,18);
  assert.equal(check(profile,"persuasione").total,18);
  for (const off of [card(2),card(4,{classFeaturesConfigured:true,enabledClassFeatureIds:[]}),
    mergeInitiativeCardFields(card(),{characterBuild:[{classId:"ranger",level:12,subclassId:"ranger-cacciatore"}]})]) {
    assert.ok(!getEnabledClassFeatures(off).some(f=>f.id===charm));
    assert.equal(off.rangerTraining.feySkill,"inganno");
    assert.equal(check(off,"none").total,9);
    assert.equal(check(off,"inganno"),null);
  }
});
test("R11a · Colpi Terribili richiede un colpo con arma, anche nelle azioni rapide personalizzate",()=>{
  const sourceItem=token("r",{initiativeCard:card(11)});
  const option=extra=>pcAttackRiderOptions({sourceItem,targetItem:token("t"),turnState:{round:2,order:["t","r"],current:0},
    action:{id:"blade",kind:"attack",label:"Spada",range:"melee",components:[{type:"slashing",formula:"1d8"}],...extra}})
    .find(o=>o.id===subclassId+"-colpi-terribili");
  assert.ok(option({})?.available);
  assert.ok(!option({save:"str",saveDC:14})?.available);
  assert.ok(!option({spellAttack:true})?.available);
});

const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {currentSceneEpoch}=await import("../src/sceneEpoch.js");
const {ID}=await import("../src/constants.js");
const {fearHint}=await import("../src/rangerHunterDefense.js");
const twist=subclassId+"-scambio-seducente";
async function prepare(level=7) {
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard:card(level)}),
    token("friend",{attitude:"ally"}),token("t",{attitude:"enemy"})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  items.forEach((item,i)=>{item.position={x:i*100,y:0};});
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["t","r"],round:1,current:0}});
}
const cast=(more={})=>activateClassFeature({sourceId:"r",featureId:twist,targetIds:["t"],
  passedById:"friend",choiceId:"spaventato",...more});
const pills=id=>meta(id).conditions?.instances || [];
const reacted=()=>pills("r").some(c=>c.condition==="Reazione usata");
test("R11b · vantaggio solo contro fascino e paura dal 7° livello",async()=>{
  for (const level of [6,7]) {
    await prepare(level);
    assert.ok(!fearHint(items[0],{condition:"Avvelenato"}));
    for (const effect of [[{condition:"Affascinato"}],{condition:"Prono",also:["Spaventato"]}])
      assert.equal(fearHint(items[0],effect).includes("Scambio Seducente"),level===7);
  }
});
test("R11b · il successo del secondo TS e l’immunità costano la reazione senza applicare condizioni",async()=>{
  for(const immune of [false,true]) {
    await prepare();
    if (immune) meta("t").initiativeCard={monster:{conditionImmunities:["Spaventato"]}};
    await cast({twistSave:immune?"failed":"passed"});
    assert.ok(reacted());
    assert.ok(!pills("t").some(c=>c.condition==="Spaventato"));
    assert.ok(!meta("r").classFeatureState?.instances?.some(i=>i.featureId===twist));
    await assert.rejects(cast({choiceId:"affascinato"}),/reazione/iu);
    await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.ok(!reacted());
  }
});
test("R11b · verifica entrambe le distanze e applica il promemoria al solo bersaglio del secondo TS",async()=>{
  await prepare();
  await assert.rejects(cast({passedById:"t"}),/divers/);
  await assert.rejects(cast({passedById:"assente"}));
  for (const item of items.slice(1)) {
    const pos=item.position;
    item.position={x:3000,y:0};
    await assert.rejects(cast(),/fuori portata/);
    item.position=pos;
  }
  assert.ok(!reacted());
  await cast();
  assert.ok(reacted());
  const effect=pills("t").find(c=>c.condition==="Spaventato");
  assert.ok(effect);
  assert.equal(effect.expiry.remaining,10);
  assert.equal(effect.saveReminder.ability,"wis");
  assert.equal(effect.saveReminder.timing,"turn-end");
  assert.ok(!pills("friend").length);
});

test("R11b · la CD del Ranger multiclasse usa Saggezza e la competenza totale",async()=>{
  await prepare();
  meta("r").initiativeCard=card(7,{spellSaveDC:18,characterBuild:[
    {classId:"ranger",level:7,subclassId},{classId:"mago",level:2}]});
  await cast();
  assert.equal(pills("t").find(c=>c.condition==="Spaventato").saveReminder.dc,15);
});
