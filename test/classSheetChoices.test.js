import test from "node:test";
import assert from "node:assert/strict";
import { createBossActionsDocument } from "../test-support/fakeBossActionsDom.js";
import { rangerEditor } from "../src/rangerTrainingControls.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { LORE, ARCHER } from "../src/classProgression.js";
import { cleanup } from "../test-support/sharedHpHarness.js";
const {mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);

function editor(t,card,ids) {
  const document=createBossActionsDocument();
  const create=document.createElement;
  document.createElement=tag=>{
    const node=create(tag);
    Object.defineProperty(node,"parentElement",{get:()=>node.parentNode});
    if (tag==="select") {
      node.add=option=>node.append(option);
      Object.defineProperty(node,"options",{get:()=>node.children});
    }
    return node;
  };
  globalThis.document=document;
  globalThis.Option=function(text,value){return Object.assign(create("option"),{textContent:text,value});};
  t.after(()=>{delete globalThis.document;delete globalThis.Option;});
  const box=create("div");
  const draft=rangerEditor(box,card,()=>{});
  const sync=features=>draft.sync(card,features.map(id=>({id})));
  sync(ids);
  return {box,draft,sync,visible:()=>box.querySelectorAll("label").filter(row=>!box.hidden && !row.hidden)};
}

test("Ranger Revised conserva le lingue già salvate, modifica solo i due nemici",t=>{
  const card={characterBuild:[{classId:"ranger-revised",level:6}],rangerTraining:{
    revised:[{type:"beast",language:"Silvano"},{type:"dragon",language:"Draconico"}]}};
  const {visible,draft}=editor(t,card,["ranger-revised-nemico-prescelto","ranger-revised-nemico-prescelto-migliorato"]);
  assert.equal(visible().length,2);
  visible()[0].querySelector("select").value="undead";
  assert.deepEqual(draft.collect().revised,[{type:"undead",language:"Silvano"},{type:"dragon",language:"Draconico"}]);
});

test("Ranger mantiene nemico, stirpi e terreno, senza campi per competenze e lingue",t=>{
  const card={characterBuild:[{classId:"ranger",level:3}],rangerTraining:{
    feySkill:"inganno",languages:["Elfico","Silvano"],terrains:["forest"],
    enemies:[{type:"humanoid",language:"Orchesco",first:"Orco",second:"Goblin"}]}};
  const {visible,draft,sync}=editor(t,card,["ranger-nemico-prescelto","ranger-esploratore-nato","ranger-viandante-fatato-fascino-ultraterreno"]);
  assert.equal(visible().length,4);
  assert.deepEqual(draft.collect(),card.rangerTraining);
  sync(["ranger-viandante-fatato-fascino-ultraterreno"]);
  assert.equal(visible().length,0);
  assert.deepEqual(draft.collect(),card.rangerTraining);
});

test("Arciere Arcano completa la scelta con un trucchetto anche senza indicare la competenza",()=>{
  for (const extra of [[],[LORE+"-nature"]]) {
    const profile={characterBuild:[{classId:"guerriero",level:3,subclassId:ARCHER}],
      enabledClassFeatureIds:[LORE,LORE+"-druidcraft",...extra]};
    assert.deepEqual(classChoiceStatus(profile).get(LORE),{count:1,limit:1,warnings:[]});
  }
});

test("Salvare la CA preserva le annotazioni di Maestria e del Kensei già presenti",()=>{
  const card={classExpertise:{bardo:["religione"],intrigue:{game:"Dadi"},whisper:{skill:"arnesi"}},
    monkKensei:{brush:"painter",weapons:["Spada","Arco"]}};
  const result=mergeInitiativeCardFields(card,{armorClass:16});
  assert.deepEqual(result.classExpertise,card.classExpertise);
  assert.equal(result.monkKensei.brush,"painter");
});

test("Nessuna scelta di competenza nelle opzioni, restano trucchetti, stili e tiri salvezza",async()=>{
  const { getAvailableClassFeatures }=await import("../src/classFeatureCatalog.js");
  const { sheetFeatureOption }=await import("../src/classChoiceCore.js");
  const { KNOWLEDGE }=await import("../src/barbarianOptions.js");
  const { COURT, SAMURAI, SAMURAI_SKILL, CAVALIER, CAVALIER_SKILL, STYLE }=await import("../src/classProgression.js");
  for (const [classId,subclassId,group] of [["guerriero",SAMURAI,SAMURAI_SKILL],["guerriero",CAVALIER,CAVALIER_SKILL],
    ["barbaro","barbaro-cammino-del-berserker",KNOWLEDGE],["guerriero",ARCHER,LORE]]) {
    const features=getAvailableClassFeatures([{classId,subclassId,level:12}]);
    const options=features.filter(f=>f.parentFeatureId===group);
    assert.ok(options.length>0,group);
    assert.deepEqual(options.filter(sheetFeatureOption).map(f=>f.grantedCantrip).sort(),
      group===LORE?["druidcraft","prestidigitation"]:[]);
    if (classId==="guerriero") assert.ok(features.filter(sheetFeatureOption).some(f=>f.parentFeatureId===STYLE));
    if (subclassId===SAMURAI) assert.ok(features.filter(sheetFeatureOption).some(f=>f.parentFeatureId===COURT));
  }
});

test("Abilità Psicorinforzata offre la spesa solo se il dado recupera la prova",async t=>{
  const { knackControls }=await import("../src/classExpertiseControls.js");
  globalThis.document=createBossActionsDocument();
  t.after(()=>delete globalThis.document);
  const card={characterBuild:[{classId:"ladro",subclassId:"ladro-lama-spirituale",level:10}]};
  const box=knackControls(card,()=>document.createElement("button"));
  const [total,dc,die]=box.querySelectorAll("input");
  total.value=12;
  dc.value=15;
  for (const [roll,spend] of [[2,false],[3,true],[9,false],["",false]]) {
    die.value=roll;
    await die.parentNode.emit("input");
    assert.equal(!!box.querySelector("button"),spend);
  }
});
