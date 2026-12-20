import test from "node:test";
import assert from "node:assert/strict";
import { disciplines } from "../scripts/audit-monk2014.mjs";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { speciesSpellCast, speciesSpellOpenRequest, speciesSpellActionId, planSpeciesSpellCost } from "../src/speciesInnateSpellCore.js";

const path="monaco-via-dei-quattro-elementi", group=path+"-discipline-elementali";
const burn="colpo-della-cenere-turbinante", attune="sintonia-elementale";
const id=name=>group+"-"+name;
const card=(level,names)=>({characterBuild:[{classId:"monaco",subclassId:path,level},{classId:"mago",level:3}],
  abilityModifiers:{wis:3,int:1},classFeaturesConfigured:true,enabledClassFeatureIds:["monaco-ki",group,...names.map(id)]});
const cast=(name,level,slotLevel)=>speciesSpellCast({actionId:speciesSpellActionId(id(name)),card:card(level,[name]),
  spellId:disciplines[name][2],slotLevel});
test("M7 · progressione e avvertenze per importazioni senza mutare la selezione",()=>{
  for (const [level,limit] of [[3,2],[5,2],[6,3],[11,4],[17,5]]) {
    const profile=card(level,[burn,"frusta-d-acqua","fiamme-della-fenice"]);
    const before=structuredClone(profile);
    const status=classChoiceStatus(profile).get(group);
    assert.equal(status.limit,limit);
    assert.equal(status.warnings.some(w=>w.includes("Sintonia")),level<6);
    assert.equal(status.warnings.some(w=>w.includes("Fiamme")),level<11);
    assert.deepEqual(profile,before);
  }
  assert.deepEqual(classChoiceStatus(card(3,[burn,attune])).get(group).warnings,[]);
});
test("M7 · dodici lanci con costo della disciplina e tre vincoli personali",()=>{
  const spells=Object.entries(disciplines).filter(([,row])=>row[2]);
  assert.equal(spells.length,12);
  for (const [name,[min,ki,spellId,slotLevel]] of spells) {
    const feature=getClassFeatureDefinition(id(name));
    const profile=card(min,[name]);
    const req=speciesSpellOpenRequest(feature,"m",profile);
    assert.equal(req?.spellId,spellId,name);
    assert.equal(req.slotSource,"none");
    assert.equal(req.slotLevel,slotLevel);
    assert.deepEqual(req.targetIds,["fly","stoneskin","gaseous-form"].includes(spellId)?["m"]:undefined);
    assert.equal(cast(name,min-1),null);
    const c=cast(name,min);
    assert.equal(c.ability,"wis");
    const result=planSpeciesSpellCost({cast:c,sourceId:"m",card:profile});
    assert.equal(result.operation.adjustment.delta,-ki,name);
    assert.equal(result.slotOperation,undefined);
    assert.equal(speciesSpellCast({actionId:req.quickActionId,card:card(min,[]),spellId}),null);
    assert.equal(planSpeciesSpellCost({cast:c,sourceId:"m",card:profile,resources:{"monaco-punti-ki":{current:0}}}).exhausted,true);
  }
});
test("M7 · potenziamento solo se utile, il tetto di ki include il costo base e ignora i livelli da Mago",()=>{
  for(const [level,max] of [[4,2],[5,3],[8,3],[9,4],[13,5],[17,6]]) {
    const c=cast(burn,level,max-1);
    assert.equal(c.slotLevel,max-1);
    assert.equal(c.feature.innateSpell.ki,max);
    assert.equal(planSpeciesSpellCost({cast:c,sourceId:"m",card:card(level,[burn])}).operation.adjustment.delta,-max);
    assert.equal(cast(burn,level,max),null);
  }
  assert.equal(cast("spiriti-della-burrasca-impetuosa",17,3),null);
  assert.equal(cast("cavalcare-il-vento",17,4),null);
  assert.equal(cast("morsa-del-vento-del-nord",9,3).feature.innateSpell.ki,4);
});
