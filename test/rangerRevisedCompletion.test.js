import test from "node:test";
import assert from "node:assert/strict";
import { cleanup, reset, token, items, meta } from "../test-support/sharedHpHarness.js";
import { UA_BEAST, ANIMAL, animalStats } from "../src/revisedBond.js";
import { UA_HUNTER } from "../src/rangerHunter.js";
import { DEEP } from "../src/rangerGloom.js";
import { rangerSpellStatus } from "../src/rangerSpells.js";
import { revisedFeatureNote } from "../src/rangerRevisedNotes.js";
import { increaseMilestones } from "../src/classProgression.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { fightingStyleDamage, defenseAC } from "../src/fightingStyle.js";
import { weaponAttackBonusFromDamage } from "../src/abilityModifiersCore.js";
import { getAvailableClassFeatures, getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { revisedWeaponBonus, greaterSaveNote } from "../src/rangerRevised.js";
import { subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
const { saveInitiativeCard, loadInitiativeCard, sanitizeInitiativeCard, mergeInitiativeCardFields }=await import("../src/initiativeCards.js");
const { activateClassFeature, syncRangerCompanion }=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureUsable}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const copy=value=>JSON.parse(JSON.stringify(value));
const row=(subclassId,level)=>({classId:"ranger-revised",level,...(level>=3?{subclassId}:{})});
const training={revised:[{type:"undead",language:"Abissale"},{type:"fiend",language:"Infernale"}]};
const card=(subclassId,level)=>({characterBuild:[row(subclassId,level)],rangerTraining:training});
const byId=id=>items.find(t=>t.id===id);

test("RR10 · importazione dei tre percorsi su 20 livelli, soglie e lista di incantesimi",()=>{
  for (const id of [UA_HUNTER,DEEP,UA_BEAST]) for (let level=1;level<=20;level++) {
    const restored=sanitizeInitiativeCard(copy(card(id,level)));
    const features=getEnabledClassFeatures(restored);
    assert.ok(features.every(f=>f.minimumLevel<=level && f.id.startsWith("ranger-revised-")));
    assert.equal(features.some(f=>f.id===ANIMAL),level>=3 && id===UA_BEAST);
    assert.equal(features.some(f=>f.id===id+"-attacco-extra"),level>=5 && id!==UA_BEAST);
    assert.equal(subclassGrantedSpells(restored).length,id===DEEP ? [3,5,9,13,17].filter(l=>level>=l).length : 0);
    assert.equal(rangerSpellStatus(restored)?.limit,level<2?undefined:1+Math.ceil(level/2));
  }
});

test("RR10 · salvataggio e rilettura della scheda multiclasse, Barovia e ritorno al PHB",async()=>{
  const profile=card(DEEP,6);
  profile.characterBuild.push({classId:"mago",level:3});
  profile.spellbook={spellIds:["alarm","cure-wounds","disguise-self","shield"],classBySpell:{alarm:"ranger-revised","cure-wounds":"ranger-revised",shield:"mago"}};
  await reset([token("r",{attitude:"pc",hp:33,hpMax:33}),token("t",{creatureType:"undead"}),token("u",{creatureType:"fiend"})]);
  await saveInitiativeCard("r","r",profile);
  const loaded=await loadInitiativeCard(byId("r"));
  const restored=sanitizeInitiativeCard(copy(loaded));
  assert.deepEqual(restored.rangerTraining.revised,training.revised);
  assert.deepEqual(rangerSpellStatus(restored).known.sort(),["alarm","cure-wounds"]);
  assert.equal(subclassGrantedSpells(restored).length,2);
  assert.equal(revisedWeaponBonus(byId("r"),byId("t"),{range:"ranged"}),4);
  assert.equal(!!greaterSaveNote(byId("r"),byId("t")),false);
  assert.equal(!!greaterSaveNote(byId("r"),byId("u")),true);
  const phb=mergeInitiativeCardFields(restored,{characterBuild:[{classId:"ranger",level:6}]});
  assert.equal(rangerSpellStatus(phb).classId,"ranger");
  assert.ok(getEnabledClassFeatures(phb).every(f=>!f.id.startsWith("ranger-revised-")));
  assert.equal(revisedWeaponBonus(token("p",{initiativeCard:phb}),byId("t"),{range:"ranged"}),0);
});

test("RR10 · ripristino degli stessi token, legame senza cumulo e uscita dal conclave",async()=>{
  await reset([token("r",{attitude:"pc",initiativeCard:card(UA_BEAST,6)}),
    token("b",{attitude:"ally",hp:7,hpMax:11,creatureType:"beast",initiativeCard:{armorClass:13,abilityModifiers:{dex:2,con:1}}})]);
  await activateClassFeature({featureId:ANIMAL,sourceId:"r",targetIds:["b"],
    animalConfig:{base:2,die:8,trained:["Furtività","Percezione"]}});
  await reset(copy(items));
  assert.equal(await syncRangerCompanion("r"),false);
  assert.equal(meta("b").hpMax,29);
  assert.equal(animalStats(meta("b")).enemies.greater,"fiend");
  meta("r").initiativeCard=card(UA_HUNTER,6);
  assert.equal(await syncRangerCompanion("r"),true);
  assert.equal(animalStats(meta("b")),undefined);
  assert.equal(meta("b").hpMax,11);
  assert.equal(meta("b").hp,7);
});

test("RR10 · tutte le 45 voci indicano dove risolverle, cinque gruppi di scelte e aumenti UA",()=>{
  const all=new Set();
  for (const id of [UA_HUNTER,DEEP,UA_BEAST]) {
    const profile=card(id,20);
    const features=getAvailableClassFeatures(profile.characterBuild);
    for(const f of features) {
      all.add(f.id);
      assert.ok(revisedFeatureNote(f),f.id);
      if ([ANIMAL,"ranger-revised-nascondersi-in-piena-vista"].includes(f.id))
        assert.equal(pcAttackFeatureUsable(f),false,f.id);
      if (["ranger-revised-svanire","ranger-revised-passo-veloce"].includes(f.id))
        assert.equal(pcAttackFeatureUsable(f),true,f.id);
    }
    assert.deepEqual(increaseMilestones(profile,features),[{classId:"ranger-revised",levels:[4,8,12,16,19]}]);
    const empty=classChoiceStatus(profile);
    assert.equal(empty.size,id===UA_HUNTER?5:1);
    const selected=[...empty.keys()].map(parent=>features.find(f=>f.parentFeatureId===parent).id);
    const choices=enabledClassFeatureIds=>[...classChoiceStatus({...profile,enabledClassFeatureIds}).values()];
    assert.ok(choices(selected).every(g=>g.limit===1 && g.count===1 && !g.warnings.length));
    assert.ok(choices(features.map(f=>f.id)).every(g=>g.count>1 && g.warnings.length));
  }
  assert.equal(all.size,45);
  assert.equal(revisedFeatureNote({id:"ranger-nemico-prescelto"}),"");
});

test("RR10 · i quattro stili si applicano ai dati della scheda e segnalano duplicati multiclasse",()=>{
  const style="ranger-revised-stile-di-combattimento-";
  const build=id=>({...card(DEEP,6),classFeaturesConfigured:true,enabledClassFeatureIds:[style+id],abilityModifiers:{dex:3}});
  const attack={range:"ranged",components:[{type:"piercing",formula:"1d8+3"}]};
  assert.equal(weaponAttackBonusFromDamage(build("tiro"),attack),8);
  assert.equal(defenseAC(build("difesa"),14),15);
  assert.equal(fightingStyleDamage(build("duellare"),{fightingStyle:"duel"}).bonus,2);
  assert.equal(fightingStyleDamage(build("combattere-con-due-armi"),{fightingStyle:"off-dex"}).bonus,3);
  const duplicate=build("tiro");
  duplicate.characterBuild.push({classId:"guerriero",level:1});
  duplicate.enabledClassFeatureIds.push("guerriero-stile-di-combattimento-tiro");
  assert.match(classChoiceStatus(duplicate).get(style.slice(0,-1)).warnings.join(" "),/già scelto/);
});

test("RR10 · Sterminatore funziona con un tiro per colpire magico, senza il bonus dell’arma",async()=>{
  const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
  const action={id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}};
  const sourceItem=token("r",{attitude:"pc",inInitiative:true,initiativeCard:{...card(DEEP,20),
    quickActions:[action],abilityModifiers:{wis:3}}});
  const targetItem=token("t",{creatureType:"undead",hp:30,hpMax:30});
  const result=buildPcAttackMutation({action,sourceItem,targetItem,attackInstanceId:"spell",spellId:"fire-bolt",
    outcome:"hit",turnState:{round:2,order:["r","t"],current:0},componentAmounts:{c1:12},foeSlayer:{mode:"damage",targetId:"t"}});
  assert.equal(result.change.afterHP,15);
});
