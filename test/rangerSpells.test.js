import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {increaseMilestones} from "../src/classProgression.js";
import {derivedCharacterStats} from "../src/characterDerivedStatsCore.js";
import {monkAttackLimit} from "../src/monkTurn.js";
import {fightingStyles} from "../src/fightingStyle.js";
import {rangerSpellStatus} from "../src/rangerSpells.js";
import {ADDITIONAL,extraRangerSpells,rangerSpells} from "../src/rangerSpellOptions.js";

const profile=(level,spellIds=[])=>({characterBuild:[{classId:"ranger",level,subclassId:"ranger-cacciatore-delle-tenebre"}],
  spellbook:{spellIds},abilityModifiers:{wis:3,dex:2,str:1}});

test("R2b · il libro distingue appresi, manuali, magie di archetipo e incantesimi opzionali",()=>{
  const base=profile(5,["hunters-mark","hunters-mark","disguise-self","rope-trick","fireball","aid","xanathar-trabocchetto"]);
  base.spellbook.manualIds=["fireball"];
  const first=rangerSpellStatus(base);
  assert.deepEqual([first.count,first.limit,first.maximum],[3,4,2]);
  assert.deepEqual(first.outside,["aid"]);
  assert.ok(!getEnabledClassFeatures(base).some(f=>f.id===ADDITIONAL));
  const selected={...base,classFeaturesConfigured:true,enabledClassFeatureIds:["ranger-incantesimi",ADDITIONAL]};
  assert.deepEqual(rangerSpellStatus(selected).warnings,[]);
  assert.equal(rangerSpellStatus({...selected,enabledClassFeatureIds:[ADDITIONAL]}),null);
  const expanded=rangerSpellStatus({...selected,spellbook:{spellIds:["darkvision"]}});
  assert.ok(expanded.choices.includes("aid") && !expanded.choices.includes("darkvision"));
  assert.ok(!expanded.choices.includes("revivify") && !expanded.choices.includes("disguise-self"));
});

test("R2b · progressione propria del Ranger e libro condiviso con un altro incantatore",()=>{
  assert.equal(rangerSpellStatus(profile(1)),null);
  const limits=[2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11];
  for (const [i,limit] of limits.entries()) {
    const level=i+2,row=rangerSpellStatus(profile(level));
    assert.deepEqual([row.limit,row.maximum],[limit,Math.ceil(level/4)]);
  }
  const multi=profile(4,["fireball","hunters-mark"]);
  multi.characterBuild.push({classId:"mago",level:5});
  const check=rangerSpellStatus(multi);
  assert.equal(check.maximum,1);
  assert.equal(check.shared,true);
  assert.match(check.summary,/condiviso/i);
  assert.ok(!check.choices.includes("darkvision"));
  const over=rangerSpellStatus(profile(2,["hunters-mark","speak-with-animals","conjure-animals"]));
  assert.equal(over.tooHigh[0],"conjure-animals");
  assert.match(over.summary,/limite/i);
});

test("R2b · 55 incantesimi PHB e Xanathar, 14 aggiunte di Tasha senza collisioni con le evocazioni PHB",()=>{
  const ids=[...rangerSpells,...extraRangerSpells];
  assert.deepEqual([rangerSpells.length,extraRangerSpells.length,new Set(ids).size],[55,14,69]);
  for (const id of ids) assert.equal(getSpellDefinition(id)?.id,id);
  assert.ok(extraRangerSpells.includes("tasha-evoca-folletto"));
  assert.ok(!ids.includes("conjure-fey"));
});

test("R2b · stile esclusivo, progressione di classe, statistiche e Attacco Extra",()=>{
  const five=profile(5);
  const stats=derivedCharacterStats(five);
  assert.deepEqual(stats.proficientSaves,["str","dex"]);
  assert.deepEqual([stats.spellAttackBonus,stats.spellSaveDC],[6,14]);
  assert.equal(monkAttackLimit(profile(4)),1);
  assert.equal(monkAttackLimit(five),2);
  assert.equal(monkAttackLimit({...five,characterBuild:[...five.characterBuild,{classId:"guerriero",level:5}]}),2);
  const high=profile(20);
  assert.deepEqual(increaseMilestones(high,getEnabledClassFeatures(high)),[{classId:"ranger",levels:[4,8,12,16,19]}]);
  const double={...five,classFeaturesConfigured:true,enabledClassFeatureIds:[
    "ranger-stile-di-combattimento-difesa","ranger-stile-di-combattimento-tiro"]};
  assert.equal(fightingStyles(double).size,1);
  for (const style of ["difesa","duellare","combattere-con-due-armi","tiro"]) {
    const selected={...five,classFeaturesConfigured:true,enabledClassFeatureIds:["ranger-stile-di-combattimento-"+style]};
    assert.ok(fightingStyles(selected).has(style));
  }
});

test("R2c · Tiro richiede uno stile effettivo, nessun cumulo e nessuna modifica al bonus scritto",async()=>{
  const {pcAttackRollBonus}=await import("../src/pcAttackCore.js");
  const {defenseAC,fightingStyleDamage}=await import("../src/fightingStyle.js");
  const bow={range:"ranged",components:[{type:"piercing",formula:"1d8+2"}]};
  const style=(level,...choices)=>({...profile(level),classFeaturesConfigured:true,
    enabledClassFeatureIds:choices.map(id=>"ranger-stile-di-combattimento-"+id)});
  const archer=style(2,"tiro");
  assert.equal(pcAttackRollBonus(bow,archer),6);
  assert.equal(pcAttackRollBonus({...bow,attackBonus:9},archer),9);
  assert.equal(pcAttackRollBonus(bow,style(1,"tiro")),4);
  assert.equal(pcAttackRollBonus(bow,{...archer,classFeaturesConfigured:false}),4);
  const two=style(2,"tiro","difesa");
  assert.equal(pcAttackRollBonus(bow,two),fightingStyles(two).has("tiro")?6:4);
  assert.equal(defenseAC(style(2,"difesa"),14),15);
  assert.equal(fightingStyleDamage(style(2,"duellare"),{range:"melee",fightingStyle:"duel"}).bonus,2);
  assert.equal(fightingStyleDamage(style(2,"combattere-con-due-armi"),{range:"melee",fightingStyle:"off-str"}).bonus,1);
});
